import { env } from 'cloudflare:workers';

export interface Comprobante {
	archivo: string;
	bytes: number;
}

export interface Transaccion {
	id: string;
	/** Monto a retirar, en centavos. */
	monto: number;
	concepto: string;
	estado: 'pendiente' | 'aprobada';
	/** Instantes en ISO 8601 (UTC). Se muestran en hora de Guayaquil. */
	creadaEn: string;
	aprobadaEn?: string;
	comprobante?: Comprobante;
}

export interface Libro {
	/** Capital definido por la persona, en centavos. */
	capital: number;
	transacciones: Transaccion[];
}

/** Error esperado cuyo mensaje se puede mostrar tal cual en pantalla. */
export class ErrorNegocio extends Error {
	estado: number;
	constructor(mensaje: string, estado = 400) {
		super(mensaje);
		this.estado = estado;
	}
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function leerJson<T>(clave: string, inicial: T) {
	const objeto = await env.BUCKET.get(clave);
	if (!objeto) return { datos: structuredClone(inicial), etag: null };
	return { datos: await objeto.json<T>(), etag: objeto.etag };
}

/**
 * Lee un JSON de R2, lo modifica y lo guarda solo si nadie lo cambió entretanto.
 * Si hubo un cambio simultáneo, vuelve a leer y repite, así no se pierde nada.
 */
export async function mutarJson<T, R>(clave: string, inicial: T, cambiar: (datos: T) => R): Promise<R> {
	let ultimoError: unknown;
	for (let intento = 0; intento < 6; intento++) {
		if (intento > 0) await esperar(150 * 2 ** intento + Math.random() * 150);
		const { datos, etag } = await leerJson(clave, inicial);
		const resultado = cambiar(datos);
		try {
			const guardado = await env.BUCKET.put(clave, JSON.stringify(datos), {
				onlyIf: etag ? { etagMatches: etag } : new Headers({ 'If-None-Match': '*' }),
				httpMetadata: { contentType: 'application/json' },
			});
			if (guardado) return resultado;
		} catch (error) {
			// R2 limita las escrituras seguidas sobre un mismo objeto.
			ultimoError = error;
		}
	}
	throw ultimoError ?? new ErrorNegocio('Hay demasiados cambios a la vez. Inténtalo de nuevo.', 409);
}

const CLAVE_LIBRO = 'datos/libro.json';
const LIBRO_VACIO: Libro = { capital: 0, transacciones: [] };

/** Identifica el estado actual del libro: cambia cada vez que se guarda algo. */
const aVersion = (etag: string | null | undefined) => etag ?? 'vacio';

export async function leerLibroConVersion() {
	const { datos, etag } = await leerJson(CLAVE_LIBRO, LIBRO_VACIO);
	return { libro: datos, version: aVersion(etag) };
}

export const leerLibro = async () => (await leerLibroConVersion()).libro;

/** Consulta la versión sin descargar los datos. */
export const leerVersion = async () => aVersion((await env.BUCKET.head(CLAVE_LIBRO))?.etag);

export const mutarLibro = <R>(cambiar: (libro: Libro) => R) => mutarJson(CLAVE_LIBRO, LIBRO_VACIO, cambiar);

export function resumir({ capital, transacciones }: Libro) {
	let retirado = 0;
	let pendiente = 0;
	for (const t of transacciones) {
		if (t.estado === 'aprobada') retirado += t.monto;
		else pendiente += t.monto;
	}
	return { capital, retirado, pendiente, saldo: capital - retirado, libre: capital - retirado - pendiente };
}

export function buscarPendiente(libro: Libro, id: string | undefined): Transaccion {
	const transaccion = libro.transacciones.find((t) => t.id === id);
	if (!transaccion) throw new ErrorNegocio('Esa transacción ya no existe.', 404);
	if (transaccion.estado !== 'pendiente') throw new ErrorNegocio('Esa transacción ya fue aprobada.', 409);
	return transaccion;
}
