import { env } from 'cloudflare:workers';
import { ErrorNegocio, mutarJson } from './libro';

const MAX_FALLOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;

/**
 * Comprueba el código de aprobación. Tras 5 fallos seguidos se bloquea 15 minutos:
 * un código de 4 dígitos se adivinaría enseguida sin este límite.
 * Cada intento se escribe (también los correctos) para que no se puedan
 * lanzar muchos a la vez contra el mismo contador.
 */
export async function exigirCodigo(codigo: unknown): Promise<void> {
	const esperado = env.CODIGO_APROBACION;
	if (!/^\d{4}$/.test(esperado ?? '')) {
		throw new ErrorNegocio('Falta configurar el secreto CODIGO_APROBACION (4 dígitos) en Cloudflare.', 500);
	}
	if (typeof codigo !== 'string' || !/^\d{4}$/.test(codigo)) {
		throw new ErrorNegocio('El código debe tener 4 dígitos.');
	}

	const error = await mutarJson('datos/intentos.json', { fallos: 0, bloqueadoHasta: 0 }, (intentos) => {
		const ahora = Date.now();
		if (intentos.bloqueadoHasta > ahora) {
			const minutos = Math.ceil((intentos.bloqueadoHasta - ahora) / 60_000);
			return new ErrorNegocio(`Demasiados intentos. Vuelve a probar en ${minutos} min.`, 429);
		}
		if (codigo === esperado) {
			intentos.fallos = 0;
			return null;
		}
		intentos.fallos++;
		if (intentos.fallos >= MAX_FALLOS) {
			intentos.fallos = 0;
			intentos.bloqueadoHasta = ahora + BLOQUEO_MS;
			return new ErrorNegocio('Código incorrecto. Aprobaciones bloqueadas durante 15 min.', 429);
		}
		const quedan = MAX_FALLOS - intentos.fallos;
		return new ErrorNegocio(`Código incorrecto. Te ${quedan === 1 ? 'queda 1 intento' : `quedan ${quedan} intentos`}.`, 403);
	});
	if (error) throw error;
}
