# Equitrak - Frontend

React con TypeScript y Vite. Rutas con React Router (loaders y actions, ADR 0007)
y formularios con React Hook Form.

## Desarrollo

```bash
npm install
npm run dev
```

Login: `/login`. Registro: `/registro`. Después de iniciar sesión, `/dashboard`
(provisional hasta JOS-39). `/` y las rutas desconocidas redirigen a `/login`. Las vistas parten de las plantillas HTML
del proyecto y usan Vercel React Best Practices.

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
  `session.ts` tiene el loader `requireAccount`, que exige una sesión.
- `src/features/dashboard/`: página provisional tras iniciar sesión, con «Cerrar sesión».
- `src/index.css`: estilos globales y variables de colores y espaciado.
- `src/routes.test.tsx`: casos UI-01 a UI-22 y navegación entre rutas.
- `src/test/setup.ts`: configuración de las pruebas.

El alcance y los criterios están en [autenticacion.md](../docs/autenticacion.md).
La revisión visual final de ambas vistas sigue pendiente.
