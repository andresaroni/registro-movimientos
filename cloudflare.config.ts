import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'registro-movimientos',
		compatibilityDate: '2026-12-01',
		// El panel no tiene inicio de sesión: no activar estas direcciones públicas
		// hasta que Cloudflare Access proteja el Worker.
		workersDev: false,
		previewUrls: false,
		env: {
			// Guarda los datos (ledger.json) y los comprobantes.
			BUCKET: bindings.r2({ name: 'registro-movimientos' }),
			// Código de 4 dígitos para aprobar. El valor nunca va en el repositorio.
			CODIGO_APROBACION: bindings.secret(),
		},
	},
});
