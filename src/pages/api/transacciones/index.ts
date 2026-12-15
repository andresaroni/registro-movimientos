import { leerCuerpo, ruta } from '../../../lib/api';
import { esMontoValido, formatear } from '../../../lib/dinero';
import { ErrorNegocio, mutarLibro, resumir } from '../../../lib/libro';

export const POST = ruta(async ({ request }) => {
	const { monto, concepto } = await leerCuerpo(request);
	if (!esMontoValido(monto) || monto === 0) throw new ErrorNegocio('Escribe un monto mayor que cero.');
	const texto = typeof concepto === 'string' ? concepto.trim().slice(0, 120) : '';
	// La hora la pone el servidor, no el dispositivo.
	const transaccion = {
		id: crypto.randomUUID(),
		monto,
		concepto: texto,
		estado: 'pendiente' as const,
		creadaEn: new Date().toISOString(),
	};
	await mutarLibro((libro) => {
		const { libre } = resumir(libro);
		if (monto > libre) {
			throw new ErrorNegocio(`El monto supera lo disponible (${formatear(libre)}), contando lo pendiente.`);
		}
		libro.transacciones.push(transaccion);
	});
	return transaccion;
});
