import { ruta } from '../../lib/api';
import { leerVersion } from '../../lib/libro';

export const GET = ruta(async () => ({ version: await leerVersion() }));
