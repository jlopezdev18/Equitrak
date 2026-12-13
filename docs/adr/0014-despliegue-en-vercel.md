# ADR 0014: Despliegue en Vercel

**Estado:** aceptada · **Fecha:** 2026-12-01 · Sustituye al
[ADR 0005](0005-despliegue-en-una-sola-url.md) · El [ADR 0016](0016-rutas-y-headers-en-la-salida-de-vercel.md)
sustituye el punto **SPA**

## Contexto

La aplicación debe estar en línea para la demostración, con pocos usuarios. El
despliegue en un servicio web de Render
([ADR 0005](0005-despliegue-en-una-sola-url.md)) se apaga tras 15 minutos sin
uso en el plan gratuito, y la primera petición tarda unos segundos.

La sesión usa una cookie que exige el mismo origen para la SPA y la API
([ADR 0006](0006-sesiones-en-servidor.md)). El backend y el paquete `shared`
están en TypeScript sin compilar ([ADR 0002](0002-typescript-y-workspaces.md)),
y la base de datos está en Neon ([ADR 0003](0003-postgresql-en-neon.md)).

## Decisión

Se despliega como **un solo proyecto en Vercel**, con la SPA y la API en el mismo
origen.

- **SPA:** Vercel sirve `frontend/dist` desde su CDN. Cualquier ruta que no
  empiece por `/api` devuelve `index.html`, para que funcionen las rutas del
  frontend al recargar la página.
- **API:** la app de Express corre como una función de Vercel.
  `backend/src/vercel.ts` exporta la app creada por `crearApp()`, y esbuild la
  empaqueta con todas sus dependencias en un solo archivo.
- **Salida:** `npm run build:vercel` genera `.vercel/output` con el formato de la
  [Build Output API](https://vercel.com/docs/build-output-api/v3): el frontend
  en `static/`, la función en `functions/api.func/` y las rutas en
  `config.json`. Así Vercel recibe JavaScript listo y no tiene que compilar el
  TypeScript del backend ni del paquete `shared`.
- **Base de datos:** la función usa la cadena de conexión _pooled_ de Neon y
  registra el `Pool` de `pg` con `attachDatabasePool` de `@vercel/functions`,
  para que las conexiones se cierren al suspender la función.
- **Despliegue a producción:** lo hace el workflow
  [Despliegue](../../.github/workflows/despliegue.yml) después de que la CI
  pasa en `main`. Genera la salida, aplica las migraciones contra Neon y
  ejecuta `vercel deploy --prebuilt --prod`. `vercel.json` desactiva los
  despliegues de Vercel desde Git.

### Opciones consideradas

- **Un servicio web en Render** ([ADR 0005](0005-despliegue-en-una-sola-url.md)):
  arranque en frío de varios segundos tras 15 minutos sin uso.
- **Express detectado por Vercel o un `api/index.ts` que Vercel compila:** el
  modo Express envía todas las peticiones a la función, también las del
  frontend, y la documentación no cubre los imports `.ts` ni un paquete del
  workspace que exporta TypeScript, como `shared`.
- **Despliegue automático de Vercel desde Git:** despliega cada push sin esperar
  a la CI y no tiene un paso de arranque donde aplicar las migraciones.
- **Migraciones en el comando de build de Vercel:** los despliegues de vista
  previa también las aplicarían sobre la base de producción.
- **Frontend en Vercel y API en otro proveedor:** dos despliegues, CORS y
  cookies entre sitios para la sesión.

## Consecuencias

**Positivas**

- La sesión funciona con una cookie normal, sin CORS.
- La SPA se sirve desde el CDN sin pasar por la función.
- Solo llega a producción un commit que pasó la CI, con sus migraciones ya
  aplicadas.

**Negativas**

- Como la función no guarda estado entre peticiones, las sesiones deben vivir en
  PostgreSQL, como ya decide el [ADR 0006](0006-sesiones-en-servidor.md).
- Express no sirve archivos estáticos en Vercel; `express.static` no se usa.
- El plan gratuito de Vercel solo ejecuta crons una vez al día, así que las
  tareas programadas siguen en GitHub Actions
  ([ADR 0009](0009-sms-y-tareas-programadas.md)).
- GitHub necesita los secretos `VERCEL_TOKEN`, `VERCEL_ORG_ID`,
  `VERCEL_PROJECT_ID` y `DATABASE_URL` de producción. Esa `DATABASE_URL` es la
  conexión directa de Neon, porque las migraciones usan transacciones; la
  variable de Vercel es la _pooled_.
- No hay despliegues de vista previa.
