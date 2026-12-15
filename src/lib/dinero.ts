// Los montos se guardan siempre en centavos (enteros) para no perder precisión.

const formato = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' });

/** Monto máximo aceptado: 10.000 millones de dólares, en centavos. */
export const MAX_CENTAVOS = 1_000_000_000_000;

export function formatear(centavos: number): string {
	return formato.format(centavos / 100);
}

/**
 * Convierte lo que escribe la persona en centavos. Acepta "1500", "1500.5",
 * "1.500,50" y "1,500.50". Devuelve null si no es un monto válido.
 */
export function aCentavos(texto: string): number | null {
	const limpio = texto.replace(/[\s$]/g, '');
	let normal: string;
	if (/^\d+([.,]\d{1,2})?$/.test(limpio)) {
		normal = limpio.replace(',', '.');
	} else if (/^[1-9]\d{0,2}(\.\d{3})+(,\d{1,2})?$/.test(limpio)) {
		normal = limpio.replaceAll('.', '').replace(',', '.');
	} else if (/^[1-9]\d{0,2}(,\d{3})+(\.\d{1,2})?$/.test(limpio)) {
		normal = limpio.replaceAll(',', '');
	} else {
		return null;
	}
	const [enteros, decimales = ''] = normal.split('.');
	const centavos = Number(enteros) * 100 + Number(decimales.padEnd(2, '0'));
	return centavos <= MAX_CENTAVOS ? centavos : null;
}

export function esMontoValido(valor: unknown): valor is number {
	return Number.isSafeInteger(valor) && (valor as number) >= 0 && (valor as number) <= MAX_CENTAVOS;
}
