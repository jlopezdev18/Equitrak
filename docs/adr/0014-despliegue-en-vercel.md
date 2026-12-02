# Despliegue en Vercel

**Estado:** aceptada · **Fecha:** 2026-12-01 · Sustituye al
[ADR 0005](0005-despliegue-en-una-sola-url.md)

La aplicación debe estar en línea para la demostración, con pocos usuarios. Se
despliega como **un solo proyecto en Vercel**, con la SPA y la API en el mismo
origen. La base de datos está en Neon ([ADR 0003](0003-postgresql-en-neon.md)).

## Decisión

- **SPA:** Vercel sirve `frontend/dist` desde su CDN. Cualquier ruta que no
  empiece por `/api` devuelve `index.html`, para que funcionen las rutas del
  frontend al recargar la página.
- **API:** la app de Express corre como una función de Vercel. Un `api/index.ts`
  exporta la app creada por `crearApp()`, y `vercel.json` envía `/api/*` a esa
  función.
- **Base de datos:** la función usa la cadena de conexión _pooled_ de Neon y
  registra el `Pool` de `pg` con `attachDatabasePool` de `@vercel/functions`,
  para que las conexiones se cierren al suspender la función.
- **Despliegue a producción:** lo hace un job de GitHub Actions después de que
  la CI pasa en `main`. El job aplica las migraciones contra Neon y luego
  ejecuta `vercel deploy --prebuilt --prod`. El despliegue automático de Vercel
  a producción queda desactivado.

## Opciones consideradas

- **Un servicio web en Render** ([ADR 0005](0005-despliegue-en-una-sola-url.md)):
  en el plan gratuito el servicio se apaga tras 15 minutos sin uso y la primera
  petición tarda unos segundos.
- **Despliegue automático de Vercel desde Git:** despliega cada push sin esperar
  a la CI y no tiene un paso de arranque donde aplicar las migraciones.
- **Migraciones en el comando de build de Vercel:** los despliegues de vista
  previa también las aplicarían sobre la base de producción.
- **Frontend en Vercel y API en otro proveedor:** dos despliegues, CORS y
  cookies entre sitios para la sesión.

## Consecuencias

- La sesión funciona con una cookie normal, sin CORS
  ([ADR 0006](0006-sesiones-en-servidor.md)). Como la función no guarda estado
  entre peticiones, las sesiones deben vivir en PostgreSQL, como ya decide ese
  ADR.
- Express no sirve archivos estáticos en Vercel; `express.static` no se usa.
- El plan gratuito de Vercel solo ejecuta crons una vez al día, así que las
  tareas programadas siguen en GitHub Actions
  ([ADR 0009](0009-sms-y-tareas-programadas.md)).
- GitHub necesita los secretos `VERCEL_TOKEN`, `VERCEL_ORG_ID`,
  `VERCEL_PROJECT_ID` y `DATABASE_URL` de producción.
