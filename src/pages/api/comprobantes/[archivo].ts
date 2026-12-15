import { env } from 'cloudflare:workers';
import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ params }) => {
	const archivo = params.archivo ?? '';
	const objeto = /^[0-9a-f-]{36}\.(webp|jpg)$/.test(archivo) ? await env.BUCKET.get(`comprobantes/${archivo}`) : null;
	if (!objeto) return new Response('Comprobante no encontrado', { status: 404 });
	return new Response(objeto.body, {
		headers: {
			'Content-Type': objeto.httpMetadata?.contentType ?? 'application/octet-stream',
			'Cache-Control': 'private, max-age=31536000, immutable',
			'X-Content-Type-Options': 'nosniff',
		},
	});
};
