# Registro de movimientos

Panel para controlar un capital y sus retiros. Cada retiro se registra como pendiente y se aprueba con un código de 4 dígitos y la foto del comprobante.

Hecho con Astro sobre Cloudflare Workers. Los datos y las imágenes se guardan en R2.

## Desarrollo

```sh
pnpm install
cp .dev.vars.example .dev.vars   # y escribe tu código de 4 dígitos
pnpm dev
```

En local, R2 se simula en `.cloudflare/state/`: no toca los datos reales.

| Comando       | Acción                                   |
| :------------ | :--------------------------------------- |
| `pnpm dev`    | Servidor local en `localhost:4321`       |
| `pnpm check`  | Revisa los tipos                         |
| `pnpm test`   | Pruebas del manejo de montos             |
| `pnpm build`  | Compila para producción                  |
| `pnpm run deploy` | Compila y publica en Cloudflare |

## Publicar en Cloudflare

1. **Activa R2** en el panel de Cloudflare (una sola vez por cuenta).
2. **Primera publicación desde tu equipo.** Crea el Worker, el bucket y el secreto con el código:

   ```sh
   pnpm cf auth login
   pnpm cf deploy --secrets-file .dev.vars
   ```

3. **Conecta GitHub.** En el Worker: Settings → Builds → Connect. Deja vacío el comando de compilación y usa `pnpm cf deploy --force` como comando de despliegue (ya compila). Con `--force`, la configuración del repositorio manda sobre la del panel de Cloudflare. Desde ahí, cada push a `main` publica solo.
4. **Protege el acceso y activa la dirección.** El panel se publica sin dirección pública porque no tiene inicio de sesión. Configura Cloudflare Access para el Worker, permite solo tu correo y después cambia `workersDev` a `true` en `cloudflare.config.ts`.

Para cambiar el código: `pnpm cf workers secrets update CODIGO_APROBACION --worker registro-movimientos`.

## Qué se guarda en R2

| Objeto                | Contenido                                         |
| :-------------------- | :------------------------------------------------ |
| `datos/libro.json`    | Capital y transacciones (montos en centavos, UTC) |
| `datos/intentos.json` | Contador de códigos fallidos                      |
| `comprobantes/*`      | Fotos optimizadas (WebP, o JPEG desde Safari)     |
