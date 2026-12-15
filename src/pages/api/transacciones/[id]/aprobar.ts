import { env } from 'cloudflare:workers';
import { ruta } from '../../../../lib/api';
import { exigirCodigo } from '../../../../lib/codigo';
import { buscarPendiente, ErrorNegocio, leerLibro, mutarLibro } from '../../../../lib/libro';

const MAX_BYTES = 5 * 1024 * 1024;

/** Reconoce el formato por el contenido, no por lo que diga el navegador. */
function detectarFormato(b: Uint8Array) {
	const texto = (desde: number, hasta: number) => String.fromCharCode(...b.subarray(desde, hasta));
	if (texto(0, 4) === 'RIFF' && texto(8, 12) === 'WEBP') return { extension: 'webp', tipo: 'image/webp' };
	if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { extension: 'jpg', tipo: 'image/jpeg' };
	return null;
}

export const POST = ruta(async ({ params, request }) => {
	const datos = await request.formData().catch(() => null);
	if (!datos) throw new ErrorNegocio('Solicitud no válida.');
	await exigirCodigo(datos.get('codigo'));

	const foto = datos.get('comprobante');
	if (!(foto instanceof File) || foto.size === 0) throw new ErrorNegocio('Falta la foto del comprobante.');
	if (foto.size > MAX_BYTES) throw new ErrorNegocio('La foto pesa demasiado (máximo 5 MB).', 413);
	const bytes = new Uint8Array(await foto.arrayBuffer());
	const formato = detectarFormato(bytes);
	if (!formato) throw new ErrorNegocio('El comprobante debe ser una imagen.', 415);

	buscarPendiente(await leerLibro(), params.id);

	const archivo = `${crypto.randomUUID()}.${formato.extension}`;
	const clave = `comprobantes/${archivo}`;
	await env.BUCKET.put(clave, bytes, { httpMetadata: { contentType: formato.tipo } });
	try {
		await mutarLibro((libro) => {
			const transaccion = buscarPendiente(libro, params.id);
			transaccion.estado = 'aprobada';
			transaccion.aprobadaEn = new Date().toISOString();
			transaccion.comprobante = { archivo, bytes: bytes.length };
		});
	} catch (error) {
		// Si un error de red ocultó una escritura que sí se hizo, no hay que borrar la foto.
		const libro = await leerLibro().catch(() => null);
		const enUso = !libro || libro.transacciones.some((t) => t.comprobante?.archivo === archivo);
		if (!enUso) await env.BUCKET.delete(clave);
		throw error;
	}
});
