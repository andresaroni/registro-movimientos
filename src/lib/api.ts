import type { APIContext, APIRoute } from 'astro';
import { ErrorNegocio } from './libro';

/** Envuelve una ruta: responde JSON y convierte los errores en mensajes legibles. */
export function ruta(manejar: (contexto: APIContext) => Promise<unknown>): APIRoute {
	return async (contexto) => {
		const headers = { 'Cache-Control': 'no-store' };
		try {
			return Response.json((await manejar(contexto)) ?? { ok: true }, { headers });
		} catch (error) {
			if (error instanceof ErrorNegocio) {
				return Response.json({ error: error.message }, { status: error.estado, headers });
			}
			console.error(error);
			return Response.json({ error: 'No se pudo guardar. Inténtalo de nuevo.' }, { status: 500, headers });
		}
	};
}

export async function leerCuerpo(request: Request): Promise<Record<string, unknown>> {
	const cuerpo = await request.json().catch(() => null);
	if (!cuerpo || typeof cuerpo !== 'object') throw new ErrorNegocio('Solicitud no válida.');
	return cuerpo as Record<string, unknown>;
}
