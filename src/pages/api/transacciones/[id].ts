import { ruta } from '../../../lib/api';
import { buscarPendiente, mutarLibro } from '../../../lib/libro';

// Solo se eliminan las pendientes: lo aprobado queda como registro permanente.
export const DELETE = ruta(async ({ params }) => {
	await mutarLibro((libro) => {
		const transaccion = buscarPendiente(libro, params.id);
		libro.transacciones.splice(libro.transacciones.indexOf(transaccion), 1);
	});
});
