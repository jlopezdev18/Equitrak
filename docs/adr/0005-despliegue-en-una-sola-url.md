# Despliegue en una sola URL en Render

**Estado:** sustituida por el [ADR 0014](0014-despliegue-en-vercel.md) ·
**Fecha:** 2026-11-19

La aplicación debe estar en línea para la demostración, con pocos usuarios. Se
despliega como **un solo servicio web en Render**: Express sirve el frontend
compilado y la API bajo `/api`, en el mismo origen. La base de datos está en
Neon ([ADR 0003](0003-postgresql-en-neon.md)).

## Opciones consideradas

- **Frontend en Vercel o Netlify y API en Render:** dos despliegues, CORS y
  cookies entre sitios para la sesión.

## Consecuencias

- La sesión funciona con una cookie normal, sin CORS
  ([ADR 0006](0006-sesiones-en-servidor.md)).
- En el plan gratuito, Render apaga el servicio tras 15 minutos sin uso y la
  primera petición tarda unos segundos. Por eso las tareas programadas no
  pueden vivir dentro del proceso ([ADR 0009](0009-sms-y-tareas-programadas.md)).
- Express debe devolver `index.html` en cualquier ruta que no sea `/api`, para
  que funcionen las rutas del frontend al recargar la página.
