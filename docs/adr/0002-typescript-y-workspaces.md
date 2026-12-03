# ADR 0002: TypeScript en todo el proyecto y paquete compartido

**Estado:** aceptada · **Fecha:** 2026-11-19

## Contexto

El frontend ya usa TypeScript estricto y el backend empezó en JavaScript. Los
mismos datos (registro, inicio de sesión, equipos, alquileres) se validan dos
veces: en el formulario del frontend y en la petición que recibe la API. Si cada
lado define sus reglas por separado, terminan divergiendo y el usuario ve un
formulario válido que la API rechaza.

## Decisión

- Se usa **TypeScript estricto también en el backend**.
- El repositorio pasa a **npm workspaces** con tres paquetes: `frontend`,
  `backend` y `shared`.
- El paquete `shared` contiene los esquemas **Zod** de los datos que viajan por
  la API. El backend valida las peticiones con ellos y el frontend los usa en
  react-hook-form mediante `zodResolver`.

### Opciones consideradas

- **Backend en JavaScript con validación propia:** mantiene dos copias de cada
  regla y no comprueba en compilación que el frontend y la API intercambien los
  mismos tipos.
- **Repositorios separados para frontend y backend:** obligaría a publicar
  `shared` como paquete y a sincronizar versiones.

## Consecuencias

**Positivas**

- Cada regla de validación se define una sola vez y los tipos de la API se
  comparten entre frontend y backend.
- Node.js 24 ejecuta TypeScript directamente; `tsc` se usa solo para comprobar
  tipos.

**Negativas**

- Las reglas locales de `frontend/src/features/auth/validation.ts` deben
  trasladarse a `shared` sin cambiar su comportamiento; las pruebas UI-01 a
  UI-16 deben seguir pasando.
- Los scripts de la raíz dejan de usar `npm --prefix` y pasan a
  `npm --workspace`.
- `shared` exporta TypeScript sin compilar, así que el despliegue necesita un
  paso de empaquetado ([ADR 0014](0014-despliegue-en-vercel.md)).
