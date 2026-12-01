# TypeScript en todo el proyecto y paquete compartido

**Estado:** aceptada · **Fecha:** 2026-11-19

El frontend ya usa TypeScript estricto y el backend empezó en JavaScript. Se usa
**TypeScript estricto también en el backend**, y el repositorio pasa a **npm
workspaces** con tres paquetes: `frontend`, `backend` y `shared`. El paquete
`shared` contiene los esquemas **Zod** de los datos que viajan por la API.

## Consecuencias

- Cada regla de validación se define una sola vez: el backend valida las
  peticiones con el esquema y el frontend lo usa en react-hook-form mediante
  `zodResolver`.
- Las reglas locales actuales de `frontend/src/features/auth/validation.ts` se
  trasladan a `shared` sin cambiar su comportamiento; las pruebas UI-01 a UI-16
  deben seguir pasando.
- Los scripts de la raíz dejan de usar `npm --prefix` y pasan a
  `npm --workspace`.
- Node.js 24 ejecuta TypeScript directamente; `tsc` se usa para comprobar tipos.
