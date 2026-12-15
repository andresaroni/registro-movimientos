import { aCentavos, formatear } from '../lib/dinero';
import { formatearFecha, formatearHora } from '../lib/fecha';
import { optimizar } from './imagen';

const uno = <T extends Element>(selector: string, dentro: Pick<ParentNode, 'querySelector'> = document) =>
	dentro.querySelector<T>(selector)!;

const aviso = uno<HTMLElement>('#aviso');
const dialogoAprobar = uno<HTMLDialogElement>('#aprobar');
const formCodigo = uno<HTMLFormElement>('[data-form="codigo"]');
const formFoto = uno<HTMLFormElement>('[data-form="foto"]');
const vistaPrevia = uno<HTMLImageElement>('.carga img');

let idActual = '';
let codigo = '';
let foto: Blob | null = null;
/** Cambia al elegir otra foto o cerrar, para descartar optimizaciones viejas. */
let turnoFoto = 0;

// --- Reloj ---
setInterval(() => {
	const ahora = new Date();
	uno('#reloj').textContent = `${formatearFecha(ahora)}, ${formatearHora(ahora)}`;
}, 1000);

// --- Comunicación ---
async function pedir(url: string, method: string, cuerpo?: object) {
	const esFormulario = cuerpo instanceof FormData;
	let respuesta: Response;
	try {
		respuesta = await fetch(url, {
			method,
			headers: esFormulario ? undefined : { 'Content-Type': 'application/json' },
			body: esFormulario ? cuerpo : JSON.stringify(cuerpo ?? {}),
		});
	} catch {
		throw new Error('Sin conexión. Revisa tu internet e inténtalo de nuevo.');
	}
	const datos = (await respuesta.json().catch(() => null)) as { error?: string } | null;
	if (!respuesta.ok || !datos) throw new Error(datos?.error ?? 'Algo falló. Recarga la página e inténtalo de nuevo.');
}

let turnoRefresco = 0;

/** Vuelve a pedir la página y reemplaza solo el contenido. */
async function refrescar() {
	const turno = ++turnoRefresco;
	const respuesta = await fetch(location.href);
	if (!respuesta.ok) throw new Error('No se pudo actualizar');
	const pagina = new DOMParser().parseFromString(await respuesta.text(), 'text/html');
	// Si entretanto se pidió otra actualización, esta ya es vieja.
	if (turno === turnoRefresco) uno('#contenido').replaceWith(uno('#contenido', pagina));
}

// --- Actualización automática ---
const CADA_MS = 5000;
let consultando = false;

/** Trae los datos solo si cambiaron en otro dispositivo o pestaña. */
async function sincronizar() {
	if (document.hidden || consultando) return;
	consultando = true;
	try {
		const respuesta = await fetch('/api/version');
		if (!respuesta.ok) return;
		const { version } = (await respuesta.json()) as { version: string };
		if (version !== uno<HTMLElement>('#contenido').dataset.version) await refrescar();
	} catch {
		// Sin conexión: se vuelve a intentar en la siguiente vuelta.
	} finally {
		consultando = false;
	}
}

setInterval(sincronizar, CADA_MS);
document.addEventListener('visibilitychange', sincronizar);

// Los filtros cambian la lista sin recargar la página.
document.addEventListener('click', (evento) => {
	const enlace = (evento.target as HTMLElement).closest<HTMLAnchorElement>('.titulo nav a');
	if (!enlace || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
	evento.preventDefault();
	history.pushState(null, '', enlace.href);
	refrescar().catch(() => location.reload());
});
window.addEventListener('popstate', () => refrescar().catch(() => location.reload()));

let relojAviso: ReturnType<typeof setTimeout>;
function avisar(texto: string) {
	aviso.textContent = texto;
	aviso.showPopover();
	clearTimeout(relojAviso);
	relojAviso = setTimeout(() => aviso.hidePopover(), 4000);
}

// --- Diálogos ---
function mostrarError(form: HTMLFormElement, texto = '') {
	uno('.error', form).textContent = texto;
}

function quitarFoto() {
	turnoFoto++;
	foto = null;
	if (vistaPrevia.src) URL.revokeObjectURL(vistaPrevia.src);
	vistaPrevia.removeAttribute('src');
	vistaPrevia.hidden = true;
	uno('.lectura', formFoto).textContent = '';
	uno<HTMLButtonElement>('button:not([type])', formFoto).disabled = true;
}

function abrir(boton: HTMLElement) {
	const dialogo = uno<HTMLDialogElement>(`#${boton.dataset.abrir}`);
	const fila = boton.closest<HTMLElement>('li[data-id]');

	for (const form of dialogo.querySelectorAll('form')) {
		form.reset();
		mostrarError(form);
		for (const lectura of form.querySelectorAll('.lectura')) lectura.textContent = '';
	}
	if (fila) {
		idActual = fila.dataset.id!;
		for (const ref of dialogo.querySelectorAll('[data-ref="monto"]')) ref.textContent = fila.dataset.monto!;
	}
	if (dialogo.id === 'capital') {
		const conCodigo = boton.dataset.conCodigo === 'true';
		uno<HTMLElement>('[data-solo-editar]', dialogo).hidden = !conCodigo;
		uno<HTMLInputElement>('.codigo', dialogo).disabled = !conCodigo;
	}
	if (dialogo === dialogoAprobar) {
		formCodigo.hidden = false;
		formFoto.hidden = true;
		quitarFoto();
	}
	if (dialogo.id === 'comprobante') {
		const url = `/api/comprobantes/${boton.dataset.archivo}`;
		uno<HTMLImageElement>('img', dialogo).src = url;
		uno<HTMLAnchorElement>('a', dialogo).href = url;
		uno('[data-ref="detalle"]', dialogo).textContent = [fila?.dataset.concepto, boton.dataset.peso]
			.filter(Boolean)
			.join(', ');
	}
	dialogo.showModal();
}

document.addEventListener('click', (evento) => {
	const objetivo = evento.target as HTMLElement;
	const boton = objetivo.closest<HTMLElement>('[data-abrir]');
	if (boton) abrir(boton);
	else if (objetivo.closest('[data-cerrar]')) objetivo.closest('dialog')?.close();
});

dialogoAprobar.addEventListener('close', () => {
	codigo = '';
	formCodigo.reset();
	quitarFoto();
});

// Muestra cómo se interpreta el monto mientras se escribe.
for (const campo of document.querySelectorAll<HTMLInputElement>('[data-dinero]')) {
	campo.addEventListener('input', () => {
		const centavos = aCentavos(campo.value);
		uno('.lectura', campo.form!).textContent =
			campo.value.trim() === '' ? '' : centavos === null ? 'Ese monto no es válido' : `Se registrará ${formatear(centavos)}`;
	});
}

// --- Foto del comprobante ---
async function elegirFoto(archivo: File | undefined) {
	if (!archivo) return;
	quitarFoto();
	mostrarError(formFoto);
	const turno = turnoFoto;
	const lectura = uno('.lectura', formFoto);
	lectura.textContent = 'Optimizando la foto…';
	try {
		const optimizada = await optimizar(archivo);
		if (turno !== turnoFoto) return;
		foto = optimizada;
		vistaPrevia.src = URL.createObjectURL(optimizada);
		vistaPrevia.hidden = false;
		const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('es-EC')} KB`;
		lectura.textContent = `Optimizada: de ${kb(archivo.size)} a ${kb(optimizada.size)}`;
		uno<HTMLButtonElement>('button:not([type])', formFoto).disabled = false;
	} catch (error) {
		if (turno !== turnoFoto) return;
		lectura.textContent = '';
		mostrarError(formFoto, (error as Error).message);
	}
}

const campoFoto = uno<HTMLInputElement>('[name="foto"]');
campoFoto.addEventListener('change', () => {
	elegirFoto(campoFoto.files?.[0]);
	campoFoto.value = ''; // permite volver a elegir la misma foto
});

const zona = uno<HTMLElement>('.carga');
for (const tipo of ['dragover', 'dragleave', 'drop'] as const) {
	zona.addEventListener(tipo, (evento) => {
		evento.preventDefault();
		zona.classList.toggle('encima', tipo === 'dragover');
		if (tipo === 'drop') elegirFoto(evento.dataTransfer?.files[0]);
	});
}

// --- Envío de formularios ---
function leerMonto(form: HTMLFormElement) {
	const centavos = aCentavos(String(new FormData(form).get('monto')));
	if (centavos === null) throw new Error('Escribe un monto válido, por ejemplo 1500,50.');
	return centavos;
}

/** Cada acción devuelve el aviso final, o nada si el diálogo debe seguir abierto. */
const acciones: Record<string, (form: HTMLFormElement) => Promise<string | void>> = {
	async capital(form) {
		await pedir('/api/capital', 'PUT', {
			capital: leerMonto(form),
			codigo: new FormData(form).get('codigo') ?? undefined,
		});
		return 'Capital guardado';
	},
	async nueva(form) {
		const concepto = new FormData(form).get('concepto');
		await pedir('/api/transacciones', 'POST', { monto: leerMonto(form), concepto });
		return 'Transacción registrada como pendiente';
	},
	async codigo(form) {
		const escrito = String(new FormData(form).get('codigo'));
		await pedir('/api/codigo', 'POST', { codigo: escrito });
		if (!dialogoAprobar.open) return;
		codigo = escrito;
		form.hidden = true;
		formFoto.hidden = false;
		campoFoto.focus();
	},
	async foto() {
		if (!foto) throw new Error('Elige la foto del comprobante.');
		const datos = new FormData();
		datos.set('codigo', codigo);
		datos.set('comprobante', foto, 'comprobante');
		await pedir(`/api/transacciones/${idActual}/aprobar`, 'POST', datos);
		return 'Transacción aprobada';
	},
	async eliminar() {
		await pedir(`/api/transacciones/${idActual}`, 'DELETE');
		return 'Transacción eliminada';
	},
};

document.addEventListener('submit', async (evento) => {
	const form = evento.target as HTMLFormElement;
	const accion = acciones[form.dataset.form ?? ''];
	if (!accion) return;
	evento.preventDefault();
	if (form.ariaBusy === 'true') return;
	const boton = uno<HTMLButtonElement>('button:not([type])', form);
	form.ariaBusy = 'true';
	boton.disabled = true;
	mostrarError(form);
	try {
		const mensaje = await accion(form);
		if (mensaje) {
			await refrescar().catch(() => location.reload());
			form.closest('dialog')!.close();
			avisar(mensaje);
		}
	} catch (error) {
		mostrarError(form, (error as Error).message);
		if (form === formCodigo) uno<HTMLInputElement>('.codigo', form).select();
	} finally {
		form.ariaBusy = null;
		boton.disabled = form === formFoto && !foto;
	}
});
