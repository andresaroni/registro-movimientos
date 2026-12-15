const LADO_MAXIMO = 1600;
const CALIDAD = 0.8;

const aBlob = (lienzo: HTMLCanvasElement, tipo: string) =>
	new Promise<Blob | null>((resolver) => lienzo.toBlob(resolver, tipo, CALIDAD));

/**
 * Reduce la foto y la convierte a WebP antes de subirla. Al redibujarla también
 * se eliminan los metadatos (ubicación, modelo del teléfono).
 * Safari no genera WebP, así que ahí se usa JPEG.
 */
export async function optimizar(archivo: File): Promise<Blob> {
	let mapa: ImageBitmap;
	try {
		mapa = await createImageBitmap(archivo);
	} catch {
		throw new Error('No se pudo abrir esa imagen. Prueba con una foto JPG, PNG o WebP.');
	}
	const escala = Math.min(1, LADO_MAXIMO / Math.max(mapa.width, mapa.height));
	const lienzo = document.createElement('canvas');
	lienzo.width = Math.max(1, Math.round(mapa.width * escala));
	lienzo.height = Math.max(1, Math.round(mapa.height * escala));
	const ctx = lienzo.getContext('2d')!;
	ctx.fillStyle = '#fff';
	ctx.fillRect(0, 0, lienzo.width, lienzo.height);
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
	mapa.close();

	let blob = await aBlob(lienzo, 'image/webp');
	if (blob?.type !== 'image/webp') blob = await aBlob(lienzo, 'image/jpeg');
	if (!blob) throw new Error('No se pudo preparar la foto. Prueba con otra.');
	return blob;
}
