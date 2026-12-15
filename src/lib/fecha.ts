export const ZONA = 'America/Guayaquil';

const fecha = new Intl.DateTimeFormat('es-EC', {
	timeZone: ZONA,
	day: '2-digit',
	month: 'short',
	year: 'numeric',
});

const hora = new Intl.DateTimeFormat('es-EC', {
	timeZone: ZONA,
	hour: '2-digit',
	minute: '2-digit',
	second: '2-digit',
	hourCycle: 'h23',
});

/** Fecha en Guayaquil, por ejemplo "15 dic 2026". */
export const formatearFecha = (d: Date | string) => fecha.format(new Date(d));

/** Hora exacta en Guayaquil, por ejemplo "18:04:31". */
export const formatearHora = (d: Date | string) => hora.format(new Date(d));
