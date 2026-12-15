import { leerCuerpo, ruta } from '../../lib/api';
import { esMontoValido, formatear } from '../../lib/dinero';
import { ErrorNegocio, mutarLibro, resumir } from '../../lib/libro';

export const PUT = ruta(async ({ request }) => {
	const { capital } = await leerCuerpo(request);
	if (!esMontoValido(capital)) throw new ErrorNegocio('Escribe un capital válido.');
	await mutarLibro((libro) => {
		const { retirado, pendiente } = resumir(libro);
		const usado = retirado + pendiente;
		if (capital < usado) {
			throw new ErrorNegocio(`El capital no puede ser menor que lo ya registrado (${formatear(usado)}).`);
		}
		libro.capital = capital;
	});
});
