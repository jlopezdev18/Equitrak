# Equitrak

[![CI](https://github.com/jlopezdev18/Equitrak/actions/workflows/ci.yml/badge.svg)](https://github.com/jlopezdev18/Equitrak/actions/workflows/ci.yml)
[![CodeQL](https://github.com/jlopezdev18/Equitrak/actions/workflows/codeql.yml/badge.svg)](https://github.com/jlopezdev18/Equitrak/actions/workflows/codeql.yml)

Sistema de Gestión de Alquileres y Seguimiento de Equipos y Maquinaria.

## Especificaciones

- [UI de inicio de sesión, registro y plan de pruebas](docs/autenticacion.md).
- [Instrucciones de trabajo y buenas prácticas React](AGENTS.md).

## Arquitectura

- [Glosario del dominio](CONTEXT.md).
- [Diagramas C4: contexto, contenedores y componentes](docs/arquitectura/c4.md).
- [Diagramas UML: casos de uso, clases, estados y secuencias](docs/arquitectura/uml.md).
- [Decisiones de arquitectura (ADRs)](docs/adr/).

## Código de verificación

LEARN-CAP-1F38DAFE

## Desarrollo local

El repositorio usa [npm workspaces](https://docs.npmjs.com/cli/using-npm/workspaces)
con tres paquetes:

| Paquete              | Carpeta     | Contenido                                                       |
| -------------------- | ----------- | --------------------------------------------------------------- |
| `@equitrak/frontend` | `frontend/` | React con TypeScript, Vite y React Hook Form.                   |
| `@equitrak/backend`  | `backend/`  | Servidor Express.                                               |
| `@equitrak/shared`   | `shared/`   | Esquemas Zod de los datos que viajan por la API, en TypeScript. |

`frontend` y `backend` importan los esquemas con `import { ... } from '@equitrak/shared'`.
Usa Node.js 24 y npm. También es compatible Node.js 22 desde la versión 22.18.

### Instalar las dependencias

Desde la raíz del proyecto, un solo comando instala los tres paquetes:

```bash
npm install
```

Hay un único `package-lock.json`, en la raíz. Para añadir una dependencia a un
paquete, indica su workspace: `npm install zod --workspace @equitrak/shared`.

### Frontend

Desde la raíz, en una terminal:

```bash
npm run dev:frontend
```

Abre la dirección que indique Vite (normalmente http://localhost:5173).
La UI de inicio de sesión está en `/` y el registro en `/#registro`.
Ambas vistas usan las plantillas HTML de Equitrak y validan los formularios localmente.

### Backend

Desde la raíz, en otra terminal:

```bash
npm run dev:backend
```

Abre http://localhost:3000 para ver `Hello World!`.
También puedes iniciar el servidor sin recarga automática con
`npm start --workspace @equitrak/backend`.

### Compilar el frontend

```bash
npm run build
```

## Pruebas con Vitest

Después de instalar las dependencias, ejecuta toda la suite desde la raíz del proyecto:

```bash
npm test
```

Para ejecutar solamente una parte de la suite desde la raíz:

```bash
npm run test:shared
npm run test:frontend
npm run test:backend
```

Para repetir automáticamente las pruebas al guardar cambios, ejecuta
`npm run test:watch` dentro de `shared/`, `frontend/` o `backend/`.

Las 37 pruebas de React usan React Testing Library y jsdom para verificar los
formularios, navegación, validaciones, teclado y avisos de vista previa. Las de Express usan
Supertest en el entorno Node de Vitest para comprobar `GET /` y la respuesta
404 de una ruta inexistente. No es necesario iniciar los servidores para
ejecutar las pruebas.

Las pruebas de `shared` comprueban sus esquemas Zod.

Los archivos de prueba usan el sufijo `.test.tsx` en el frontend, `.test.ts` en
`shared` y `.test.js` en el backend. `backend/app.js` define la aplicación Express y
`backend/index.js` inicia el servidor en el puerto 3000.

Documentación: [Vitest](https://vitest.dev/guide/) y
[React Testing Library](https://testing-library.com/docs/react-testing-library/intro/).

`npm run typecheck` verifica los tipos de `shared` y del frontend. `npm run build`
comprueba los tipos del frontend antes de compilar.

## Formato, lint e integración continua

Los comandos siguientes se ejecutan desde la raíz:

| Comando                | Acción                                                             |
| ---------------------- | ------------------------------------------------------------------ |
| `npm run format`       | Aplicar Prettier a todo el proyecto.                               |
| `npm run format:check` | Comprobar el formato sin modificar archivos.                       |
| `npm run lint`         | Revisar JavaScript y TypeScript de todo el proyecto con Oxlint.    |
| `npm run lint:fix`     | Aplicar las correcciones automáticas seguras de Oxlint.            |
| `npm run fix`          | Aplicar las correcciones de lint y después el formato de Prettier. |
| `npm run typecheck`    | Comprobar los tipos de TypeScript de `shared` y del frontend.      |
| `npm run build`        | Compilar el frontend con Vite.                                     |
| `npm run check`        | Reproducir la CI: formato, lint, tipos, pruebas y compilación.     |

Prettier incluye TypeScript, JavaScript, CSS, HTML, JSON, Markdown y YAML.
Se excluyen dependencias, archivos generados, lockfiles y las skills de `.agents/`.
Oxlint conserva las reglas React de `frontend/.oxlintrc.json` y revisa también
el código del backend.

### Integración continua

La CI usa GitHub Actions y se ejecuta en cada pull request, en cada push a `main`
y de forma manual. Antes de abrir un pull request, ejecuta `npm run check` en local:
hace las mismas comprobaciones.

El workflow [CI](.github/workflows/ci.yml) usa Node.js 24 e instala las
dependencias de los tres paquetes con `npm ci` desde la raíz. Tiene tres jobs que se
ejecutan en paralelo:

| Check                              | Comprobaciones                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------- |
| `Formato y lint`                   | Prettier y Oxlint en todo el proyecto.                                                |
| `Frontend: tipos, pruebas y build` | Tipos de `shared` y del frontend, pruebas de ambos con Vitest y compilación con Vite. |
| `Backend: pruebas`                 | Pruebas de Vitest y Supertest del backend.                                            |

El workflow [CodeQL](.github/workflows/codeql.yml) analiza la seguridad del
código JavaScript y TypeScript en cada pull request, en cada push a `main` y
cada lunes. Los resultados aparecen en la pestaña **Security → Code scanning**
del repositorio.

La rama `main` está protegida: solo acepta cambios mediante pull request y
cuando los cuatro checks anteriores están en verde.
