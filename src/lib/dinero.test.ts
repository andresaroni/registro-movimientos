import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aCentavos, formatear } from './dinero.ts';

test('interpreta los formatos habituales', () => {
	const casos: [string, number | null][] = [
		['1500', 150000],
		['1500.5', 150050],
		['1500,05', 150005],
		['1.500', 150000],
		['1,500', 150000],
		['1.500,50', 150050],
		['$ 1,500.50', 150050],
		['1.234.567,89', 123456789],
		['0.29', 29],
		['0', 0],
		['', null],
		['abc', null],
		['-5', null],
		['0.500', null],
		['1.50,20', null],
		['1500.555', null],
		['99999999999999', null],
	];
	for (const [texto, esperado] of casos) assert.equal(aCentavos(texto), esperado, texto);
});

test('formatea en dólares', () => {
	assert.equal(formatear(123456789), '$1.234.567,89');
});
