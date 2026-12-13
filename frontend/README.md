# Equitrak - Frontend

React con TypeScript y Vite. Rutas con React Router (loaders y actions, ADR 0007)
y formularios con React Hook Form.

## Desarrollo

Desde la raíz del repositorio, `npm install` instala los tres paquetes y
`npm run dev:frontend` inicia Vite. Vite reenvía `/api` a la API en
http://localhost:3000 (`npm run dev:backend`); la puesta en marcha completa está
en el [README de la raíz](../README.md#puesta-en-marcha-desde-cero).

Login: `/login`. Registro: `/registro`. Las vistas del personal (`/dashboard`,
`/equipos`, `/clientes`…) comparten un layout que exige sesión; Personal y
Reportes son solo para el admin. `/` redirige a `/login`, y las rutas
desconocidas muestran «Página no encontrada». Las vistas parten de las
plantillas HTML del proyecto y usan Vercel React Best Practices.

## Comandos

| Comando              | Uso                                   |
| -------------------- | ------------------------------------- |
| `npm test`           | Ejecutar las pruebas de la UI.        |
| `npm run test:watch` | Repetir pruebas al guardar cambios.   |
| `npm run typecheck`  | Comprobar los tipos de TypeScript.    |
| `npm run lint`       | Revisar el código con Oxlint.         |
| `npm run build`      | Comprobar tipos y compilar a `dist/`. |
| `npm run preview`    | Servir la compilación localmente.     |

## Estructura

- `src/routes.tsx`: rutas de la aplicación; reúne las de cada módulo.
- `src/features/<modulo>/`: un módulo por carpeta, con sus rutas en `routes.tsx`.
- `src/features/auth/`: vistas, actions, `AuthForm`, componentes de formulario, tipos, reglas y CSS.
  `session.ts` tiene los loaders de sesión y `useCurrentAccount`; `LogoutButton` cierra la sesión.
- `src/features/layout/`: layout del personal, sus rutas, la lista de secciones, `RequireAdmin`,
  las páginas provisionales y su CSS ([layout.md](../docs/layout.md)).
- `src/features/dashboard/`: dashboard provisional hasta JOS-59.
- `src/index.css`: estilos globales y variables de colores y espaciado.
- `src/routes.test.tsx`: casos UI-01 a UI-23 y navegación entre rutas.
- `src/features/layout/AppLayout.test.tsx`: casos APP-01 a APP-08 del layout.
- `src/test/setup.ts`: configuración de las pruebas. Ninguna llega a la red: por defecto
  no hay sesión.
- `src/test/api.ts`: `mockApi` simula las respuestas de la API por método y URL.

El alcance y los criterios están en [autenticacion.md](../docs/autenticacion.md).
La revisión visual final de ambas vistas sigue pendiente.
