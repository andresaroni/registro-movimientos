import { leerCuerpo, ruta } from '../../lib/api';
import { exigirCodigo } from '../../lib/codigo';

export const POST = ruta(async ({ request }) => exigirCodigo((await leerCuerpo(request)).codigo));
