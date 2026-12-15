// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

// https://astro.build/config
export default defineConfig({
	output: 'server',
	// No se usan sesiones ni astro:assets: así no se crean recursos KV ni Images.
	session: false,
	adapter: cloudflare({ imageService: 'passthrough' }),
});
