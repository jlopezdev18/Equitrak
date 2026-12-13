# ADR 0016: Rutas, página 404 y headers en la salida de Vercel

**Estado:** aceptada · **Fecha:** 2026-12-05 · Sustituye el punto **SPA** del
[ADR 0014](0014-despliegue-en-vercel.md)

## Contexto

El [ADR 0014](0014-despliegue-en-vercel.md) decidía que cualquier ruta que no
empezara por `/api` devolviera `index.html`. Así funcionaban las rutas del
frontend al recargar, pero una ruta inexistente, como `/no-existe`, respondía
`200` con la aplicación vacía, y quien no ejecuta JavaScript (buscadores,
`curl`, la vista previa de un enlace) no veía ni el formulario de inicio de
sesión ni la página no encontrada.

Además, todas las respuestas deben llevar headers de seguridad, también los
archivos estáticos que no pasan por Express. Con `vercel deploy --prebuilt`,
Vercel no aplica los `headers` de `vercel.json`: solo lee el
`.vercel/output/config.json` que genera `npm run build:vercel`.

## Decisión

`backend/src/scripts/salida-vercel.ts` escribe en `config.json` todas las reglas
de las respuestas, en este orden:

1. **Headers de seguridad** (`X-Content-Type-Options`, `X-Frame-Options`,
   `Referrer-Policy` y `Strict-Transport-Security`) en cualquier ruta, con
   `continue: true`. Es su única fuente: Express no los envía.
2. **`/` y `/login`** responden `login.html`: el `index.html` compilado con el
   formulario de inicio de sesión ya renderizado por React al compilar
   (`frontend/vite.config.ts`).
3. Los **archivos de `static/`** que existen.
4. **`/api`** y lo que cuelga de ella va a la función de la API.
5. Las **rutas conocidas del frontend** y lo que cuelga de ellas responden
   `index.html` con `200`. La lista está en `shared/src/rutas-del-frontend.ts`.
6. **Cualquier otra ruta** responde `404.html` con estado `404`: el
   `index.html` con la página «Página no encontrada» ya escrita.

### Opciones consideradas

- **Mantener `index.html` en cualquier ruta (ADR 0014):** las rutas inexistentes
  responden `200` y el HTML no tiene contenido sin JavaScript.
- **Headers en `vercel.json`:** Vercel no los aplica con `--prebuilt`.
- **Headers en Express:** no cubrirían los archivos estáticos del CDN, y dos
  fuentes podrían enviar valores distintos.
- **Renderizar en el servidor todas las vistas:** las vistas del personal exigen
  sesión, así que solo el login y la página no encontrada se benefician.

## Consecuencias

**Positivas**

- Una ruta inexistente responde un `404` real, con su página legible sin
  JavaScript.
- `/` y `/login` muestran el formulario en el HTML, antes de que cargue React.
- Los headers de seguridad cubren el frontend, `index.html`, las páginas
  estáticas y `/api`, y `salida-vercel.test.ts` lo comprueba.

**Negativas**

- Cada ruta de primer nivel nueva de `frontend/src/routes.tsx` debe añadirse a
  `shared/src/rutas-del-frontend.ts`; si no, en producción responde `404`.
  `frontend/src/routes.vercel.test.ts` falla si no coinciden.
- La compilación del frontend renderiza el login para Node, así que tarda más y
  `renderLogin.test.tsx` debe comprobar que coincide con lo que muestra React.
- Los headers no aparecen en desarrollo (`npm run dev:backend` y
  `npm run dev:frontend`), solo en la salida de Vercel.
