import { leerCuerpo, ruta } from '../../lib/api';
import { exigirCodigo } from '../../lib/codigo';
import { esMontoValido, formatear } from '../../lib/dinero';
import { ErrorNegocio, leerLibro, mutarLibro, resumir } from '../../lib/libro';

// Definir el capital por primera vez es libre; editarlo después exige el código.
export const PUT = ruta(async ({ request }) => {
	const { capital, codigo } = await leerCuerpo(request);
	if (!esMontoValido(capital)) throw new ErrorNegocio('Escribe un capital válido.');

	const yaDefinido = new ErrorNegocio('El capital ya está definido. Vuelve a abrir esta ventana para editarlo con el código.', 409);
	const editando = (await leerLibro()).capital !== 0;
	if (editando) {
		if (codigo === undefined) throw yaDefinido;
		await exigirCodigo(codigo);
	}

	await mutarLibro((libro) => {
		// Alguien lo definió mientras se procesaba esta solicitud.
		if (!editando && libro.capital !== 0) throw yaDefinido;
		const { retirado, pendiente } = resumir(libro);
		const usado = retirado + pendiente;
		if (capital < usado) {
			throw new ErrorNegocio(`El capital no puede ser menor que lo ya registrado (${formatear(usado)}).`);
		}
		libro.capital = capital;
	});
});
