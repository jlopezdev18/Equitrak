# Equitrak

[![CI](https://github.com/jlopezdev18/Equitrak/actions/workflows/ci.yml/badge.svg)](https://github.com/jlopezdev18/Equitrak/actions/workflows/ci.yml)
[![CodeQL](https://github.com/jlopezdev18/Equitrak/actions/workflows/codeql.yml/badge.svg)](https://github.com/jlopezdev18/Equitrak/actions/workflows/codeql.yml)
[![Despliegue](https://github.com/jlopezdev18/Equitrak/actions/workflows/despliegue.yml/badge.svg)](https://github.com/jlopezdev18/Equitrak/actions/workflows/despliegue.yml)
[![SonarCloud](https://github.com/jlopezdev18/Equitrak/actions/workflows/sonarcloud.yml/badge.svg)](https://github.com/jlopezdev18/Equitrak/actions/workflows/sonarcloud.yml)

[![Quality Gate](https://sonarcloud.io/api/project_badges/measure?project=jlopezdev18_Equitrak&metric=alert_status)](https://sonarcloud.io/summary/overall?id=jlopezdev18_Equitrak)
[![Cobertura](https://sonarcloud.io/api/project_badges/measure?project=jlopezdev18_Equitrak&metric=coverage)](https://sonarcloud.io/component_measures?id=jlopezdev18_Equitrak&metric=coverage)
[![Bugs](https://sonarcloud.io/api/project_badges/measure?project=jlopezdev18_Equitrak&metric=bugs)](https://sonarcloud.io/project/issues?id=jlopezdev18_Equitrak&types=BUG)
[![Vulnerabilidades](https://sonarcloud.io/api/project_badges/measure?project=jlopezdev18_Equitrak&metric=vulnerabilities)](https://sonarcloud.io/project/issues?id=jlopezdev18_Equitrak&types=VULNERABILITY)
[![Code smells](https://sonarcloud.io/api/project_badges/measure?project=jlopezdev18_Equitrak&metric=code_smells)](https://sonarcloud.io/project/issues?id=jlopezdev18_Equitrak&types=CODE_SMELL)
[![Duplicación](https://sonarcloud.io/api/project_badges/measure?project=jlopezdev18_Equitrak&metric=duplicated_lines_density)](https://sonarcloud.io/component_measures?id=jlopezdev18_Equitrak&metric=duplicated_lines_density)

Sistema de Gestión de Alquileres y Seguimiento de Equipos y Maquinaria.

**Producción:** https://equitrak-xi.vercel.app

## Uso

- [Manual de usuario por rol](docs/manual-de-usuario.md): cómo registrarse,
  reservar, entregar, devolver, facturar, cobrar, gestionar el mantenimiento y
  consultar los reportes.
- [Datos de demostración](docs/datos-demo.md): qué carga `npm run seed:demo` y
  sus cuentas.

## Especificaciones

- [UI de inicio de sesión, registro y plan de pruebas](docs/autenticacion.md).
- [Layout de la aplicación del personal](docs/layout.md) y
  [dashboard](docs/dashboard.md).
- [Personal: aprobar cuentas y gestionar el personal](docs/personal.md).
- [Categorías](docs/catalogo.md), [equipos](docs/equipos.md) y
  [clientes](docs/clientes.md): vistas, API y casos de prueba.
- [Alquileres](docs/alquileres.md) y
  [disponibilidad y estado mostrado](docs/disponibilidad.md).
- [Facturación y pagos](docs/facturacion.md) y
  [mantenimiento](docs/mantenimiento.md).
- [Reportes](docs/reportes.md) y
  [recordatorios por WhatsApp](docs/notificaciones.md).
- [Instrucciones de trabajo y buenas prácticas React](AGENTS.md).

## Arquitectura

- [Glosario del dominio](CONTEXT.md).
- [Diagramas C4: contexto, contenedores y componentes](docs/arquitectura/c4.md).
- [Diagramas UML: casos de uso, clases, estados y secuencias](docs/arquitectura/uml.md).
- [Esquema de la base de datos](docs/arquitectura/base-de-datos.md).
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

### Requisitos

| Herramienta    | Versión                              | Para qué                                                      |
| -------------- | ------------------------------------ | ------------------------------------------------------------- |
| Node.js        | 24. También funciona desde la 22.18. | Ejecuta el backend en TypeScript sin compilar, Vite y Vitest. |
| npm            | La que trae Node.js.                 | Instala los tres workspaces con el `package-lock.json` (v3).  |
| Docker Desktop | Con Docker Compose.                  | PostgreSQL 17 local, en el puerto 5433.                       |
| Git            | Cualquier versión reciente.          | Clonar el repositorio.                                        |

En desarrollo se usan los puertos 3000 (API), 5173 (Vite) y 5433 (PostgreSQL).

### Puesta en marcha desde cero

Con estos pasos el proyecto arranca en local con los datos de demostración. Cada
uno se explica en las secciones siguientes.

1. Clona el repositorio e instala las dependencias:

   ```bash
   git clone https://github.com/jlopezdev18/Equitrak.git
   cd Equitrak
   npm install
   ```

2. Crea `backend/.env` desde el ejemplo: `cp backend/.env.example backend/.env`.
3. Inicia PostgreSQL y crea las tablas: `npm run db:up` y `npm run db:migrate`.
4. Carga los datos de demostración: `npm run seed:demo`.
5. En `backend/.env`, descomenta las cuatro variables `ADMIN_*`, cambia la
   contraseña y crea tu admin con `npm run seed:admin`
   ([Primer admin](#primer-admin)).
6. En una terminal, `npm run dev:backend`; en otra, `npm run dev:frontend`.
7. Abre http://localhost:5173/login e inicia sesión con `ADMIN_CORREO` y
   `ADMIN_CONTRASENA`. El dashboard muestra los equipos por estado, los
   alquileres vencidos y las entregas y devoluciones de hoy y de mañana de la
   demostración. Para entrar como empleado, usa `empleado.demo@example.com` /
   `demo-empleado-2026`.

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
La UI de inicio de sesión está en `/login` y el registro en `/registro`; `/` redirige a `/login`.
Ambas vistas usan las plantillas HTML de Equitrak, validan los formularios y los
envían a la API. Para iniciar sesión, la API debe estar en marcha y la cuenta,
aprobada. El primer admin se crea con `npm run seed:admin` (ver
[Primer admin](#primer-admin)).

En desarrollo, Vite reenvía las peticiones a `/api` a http://localhost:3000
(`server.proxy` en `frontend/vite.config.ts`). Si el backend usa otro `PORT`,
el frontend no lo encuentra y la API responde `502`. El frontend no lee
variables de entorno, así que no tiene `.env`.

### Base de datos

El backend usa PostgreSQL con [Drizzle](https://orm.drizzle.team/) (ADR 0003 y 0004).
En local, PostgreSQL corre en Docker; en producción, en [Neon](https://neon.com/).
Hace falta [Docker Desktop](https://www.docker.com/products/docker-desktop/).

La primera vez, crea `backend/.env` a partir de `backend/.env.example`. Ya trae la
`DATABASE_URL` del contenedor local, y Git ignora el archivo:

```bash
cp backend/.env.example backend/.env
```

Después, desde la raíz:

```bash
npm run db:up       # Inicia PostgreSQL en Docker y espera a que esté listo
npm run db:migrate  # Aplica las migraciones pendientes
```

| Comando               | Acción                                                                     |
| --------------------- | -------------------------------------------------------------------------- |
| `npm run db:up`       | Iniciar PostgreSQL con `docker compose` en el puerto **5433**.             |
| `npm run db:down`     | Detener el contenedor. Los datos se conservan en un volumen de Docker.     |
| `npm run db:migrate`  | Aplicar las migraciones de `backend/drizzle/` a la base de `DATABASE_URL`. |
| `npm run db:generate` | Generar una migración a partir de los `schema.ts` de los módulos.          |
| `npm run db:exportar` | Escribir en `docs/db-export.json` el esquema real de la base.              |
| `npm run seed:demo`   | Cargar los datos de demostración. Se puede repetir sin duplicarlos.        |
| `npm run seed:admin`  | Crear el primer admin con las variables `ADMIN_*`. Se puede repetir.       |

El contenedor usa el puerto 5433 para no chocar con un PostgreSQL instalado en el
equipo, que suele ocupar el 5432. Crea dos bases: `equitrak` para desarrollo y
`equitrak_test` para las pruebas. `equitrak_test` solo se crea la primera vez
que se inicia el volumen (`docker/postgres/01-crear-base-de-pruebas.sql`). Si el
volumen es anterior y la base no existe, créala con:

```bash
docker compose exec postgres psql -U equitrak -d postgres -c "create database equitrak_test"
```

Cada módulo define sus tablas en `backend/src/modules/<modulo>/schema.ts`, y
`npm run db:generate` crea la migración correspondiente. El SQL que Drizzle no
genera, como la restricción contra alquileres solapados, va en una migración
escrita a mano: `npm run db:generate -- --custom --name=<nombre>`. La primera
migración activa la extensión `btree_gist`, que esa restricción necesita.

Para aplicar las migraciones en Neon, ejecuta `npm run db:migrate` con la
`DATABASE_URL` de Neon (_Connection string_ en el panel del proyecto).

`npm run db:exportar` lee de `pg_catalog` las tablas del esquema `public`, con
sus filas, columnas, índices, llaves foráneas y políticas RLS, y las escribe en
`docs/db-export.json`. Al terminar muestra el resumen de esos números. El archivo
de la entrega se genera con la `DATABASE_URL` de Neon, nunca a mano.

`npm run seed:demo` carga datos inventados para la demostración: tres cuentas
del personal, 5 categorías, 20 equipos en todos sus estados, 10 clientes, un
alquiler por cliente en todos los estados (uno vencido), 4 facturas (pagada, con
saldo, sin pagos y anulada) y 3 órdenes de mantenimiento. Las fechas se calculan
respecto al día en que se ejecuta. Usa los `service` de cada módulo, así que
respeta las mismas reglas que la API, y se puede ejecutar varias veces: lo que
ya existe no se vuelve a crear y la segunda vez muestra todas las filas en 0.
Los teléfonos de la demo empiezan por `+504 0000`, que no existe; con
`DEMO_TELEFONO`, los dos clientes que reciben mensajes usan ese número. Detalle,
cuentas y uso en una branch de Neon: [docs/datos-demo.md](docs/datos-demo.md).

### Primer admin

Las cuentas creadas desde el registro quedan pendientes hasta que un admin las
apruebe, así que el primer admin se crea con un script (ADR 0006). Define estas
variables en `backend/.env` o en el entorno; `backend/.env.example` trae un
ejemplo comentado:

| Variable           | Descripción                                                       |
| ------------------ | ----------------------------------------------------------------- |
| `ADMIN_NOMBRE`     | Nombre y apellido.                                                |
| `ADMIN_CORREO`     | Correo con el que inicia sesión. Se guarda en minúsculas.         |
| `ADMIN_TELEFONO`   | Teléfono, con 7 caracteres como mínimo.                           |
| `ADMIN_CONTRASENA` | Contraseña, con 8 caracteres como mínimo. Se guarda con argon2id. |

Después, desde la raíz:

```bash
npm run seed:admin
```

El script crea la cuenta con rol `admin` y estado `aprobada`, lista para
iniciar sesión. Si una variable falta o no es válida, dice cuál y termina con
código 1 sin tocar la base. Si el correo ya es de un admin aprobado, no cambia
nada, ni siquiera la contraseña, así que se puede repetir. Si es de otra cuenta,
como una pendiente creada desde el registro, termina con un error y no la
modifica.

En producción, ejecútalo una vez con la `DATABASE_URL` de Neon del rol dueño de
las tablas, la misma que usan las migraciones, y con las variables `ADMIN_*`
definidas solo en esa terminal. No hace falta configurarlas en Vercel.

### Credenciales de demostración

El repositorio no guarda ninguna contraseña real: cada entorno tiene las
credenciales que se eligen al crear su admin.

- **En local**, inicia sesión con el `ADMIN_CORREO` y la `ADMIN_CONTRASENA` que
  pusiste en `backend/.env` al ejecutar `npm run seed:admin`.
- **En producción** (https://equitrak-xi.vercel.app), el admin se crea con el
  mismo script contra Neon, como se explica arriba. Sus credenciales no se
  guardan en el repositorio: se entregan aparte a quien evalúa el proyecto.
- **Cuentas de la demo**, que crea `npm run seed:demo` con contraseñas públicas:

  | Correo o teléfono                            | Contraseña            | Para qué                                            |
  | -------------------------------------------- | --------------------- | --------------------------------------------------- |
  | `empleado.demo@example.com` o `+50400000002` | `demo-empleado-2026`  | Empleado aprobado: entra sin más pasos.             |
  | `pendiente.demo@example.com`                 | `demo-pendiente-2026` | Admin pendiente: otro admin la aprueba en Personal. |

  No las uses en una base con datos reales.

- **Otra cuenta de empleado:** créala como admin con **Crear empleado** en
  **Personal**; entra con su teléfono ([personal.md](docs/personal.md)). El
  registro de `/registro` crea cuentas de admin pendientes.
- `admin.demo@example.com`, que crea `npm run seed:demo`, no puede iniciar
  sesión: registra las operaciones de la demo. No lo uses como `ADMIN_CORREO`:
  como ya es un admin aprobado, `seed:admin` responde que ya existe y no le
  pone contraseña.

### Backend

Con la base de datos iniciada, desde la raíz, en otra terminal:

```bash
npm run dev:backend
```

Abre http://localhost:3000/api/salud: debe responder `{"estado":"ok"}`.
También puedes iniciar el servidor sin recarga automática con
`npm start --workspace @equitrak/backend`.

El backend está en TypeScript estricto y Node.js lo ejecuta directamente, sin compilar.
Es un monolito modular (ADR 0001):

| Ruta                                    | Contenido                                                                |
| --------------------------------------- | ------------------------------------------------------------------------ |
| `backend/src/server.ts`                 | Valida la configuración e inicia el servidor.                            |
| `backend/src/vercel.ts`                 | Punto de entrada de la función de Vercel en producción.                  |
| `backend/src/app.ts`                    | Crea la aplicación Express y monta la API bajo `/api`.                   |
| `backend/src/shared/`                   | Lo transversal: configuración, arranque, errores y base de datos.        |
| `backend/src/scripts/`                  | Scripts de línea de comandos, como `migrar.ts` y `sembrar-admin.ts`.     |
| `backend/src/test/`                     | Preparación y ayudantes de las pruebas contra PostgreSQL.                |
| `backend/drizzle/`                      | Migraciones SQL, generadas por Drizzle o escritas a mano.                |
| `backend/src/modules/<modulo>/`         | Un módulo por área, con `routes`, `service` y `repository`.              |
| `backend/src/modules/<modulo>/index.ts` | Interfaz pública del módulo: los demás módulos solo importan desde aquí. |

Oxlint impide importar el `repository` de otro módulo.

`server.ts`, `migrar.ts` y `sembrar-admin.ts` arrancan con `ejecutarTarea` de
`backend/src/shared/arranque.ts`: valida la configuración, ejecuta la tarea y
devuelve el código de salida, que el archivo de entrada pasa a `process.exit`.
Si algo falla, muestra el error en una línea con su cadena de causas, sin la pila
ni los valores de las variables, y el proceso termina con código 1.

La configuración se lee de variables de entorno, o de `backend/.env` si existe, y
se valida con Zod al arrancar. Si una variable falta o no es válida, el servidor
muestra cuál y no arranca:

| Variable                             | Valor por defecto                 | Descripción                                                             |
| ------------------------------------ | --------------------------------- | ----------------------------------------------------------------------- |
| `DATABASE_URL`                       | Obligatoria                       | URL de PostgreSQL (`postgres://` o `postgresql://`).                    |
| `PORT`                               | `3000`                            | Puerto del servidor.                                                    |
| `NODE_ENV`                           | `development`                     | `development`, `test` o `production`.                                   |
| `TAREAS_CLAVE`                       | Obligatoria en producción         | Clave de `POST /api/tareas/recordatorios`, de 32 caracteres o más.      |
| `MENSAJES_PROVEEDOR`                 | `consola`; `twilio` en producción | `consola` o `twilio`. En producción solo se acepta `twilio`.            |
| `TWILIO_ACCOUNT_SID`                 | Obligatoria con `twilio`          | Account SID de Twilio (`AC…`).                                          |
| `TWILIO_AUTH_TOKEN`                  | Obligatoria con `twilio`          | Auth Token de Twilio.                                                   |
| `TWILIO_FROM`                        | Obligatoria con `twilio`          | Número de WhatsApp de Twilio en formato E.164, sin `whatsapp:` (`+1…`). |
| `TWILIO_PLANTILLA_RECORDATORIO`      | Sin plantilla                     | ContentSid (`HX…`) de la plantilla del recordatorio aprobada por Meta.  |
| `TWILIO_PLANTILLA_AVISO_VENCIMIENTO` | Sin plantilla                     | ContentSid (`HX…`) de la plantilla del aviso de vencimiento.            |

#### Mensajes por WhatsApp

Los recordatorios y los avisos de vencimiento salen por el _adapter_
`EnviadorMensajes` del módulo `notificaciones`
([ADR 0017](docs/adr/0017-whatsapp-con-twilio-y-plantillas.md)). Con `consola`, en
desarrollo y pruebas, cada mensaje se escribe en el log y no se envía nada; las
pruebas leen los mensajes de `EnviadorMensajesConsola.enviados`. Con `twilio`, la
API envía por WhatsApp con la API REST de Twilio y, si falla, lanza un
`ErrorEnvioMensaje` (502 `MENSAJE_NO_ENVIADO`) cuyo detalle no incluye las claves.

WhatsApp solo acepta texto libre durante las 24 horas siguientes al último
mensaje del cliente; fuera de esa ventana exige una plantilla aprobada por Meta.
Por eso, si hay una plantilla configurada para el tipo de mensaje, se envía la
plantilla con sus variables; si no, se envía el texto. El texto de cada plantilla
está en `backend/src/modules/notificaciones/mensaje.ts` y es el que hay que
registrar en Meta, con sus variables `{{1}}` (equipo), `{{2}}` (obra) y `{{3}}`
(fecha de fin).

Para probar un envío real con el sandbox de WhatsApp de Twilio:

1. En la consola de Twilio, abre **Messaging → Try it out → Send a WhatsApp
   message** y anota el número del sandbox (`+14155238886`) y su palabra de
   unión.
2. Desde el WhatsApp del teléfono de destino, envía `join <palabra>` a ese
   número. La unión caduca a los tres días y abre la ventana de 24 horas.
3. En `backend/.env`, pon `MENSAJES_PROVEEDOR=twilio`, el Account SID, el Auth
   Token y `TWILIO_FROM=+14155238886`, sin plantillas: el sandbox no admite
   plantillas propias.
4. Desde `backend/`, con el teléfono unido:

   ```bash
   node --env-file=.env -e "import('./src/shared/config.ts').then(async ({ cargarConfig }) => { const { crearEnviadorMensajes } = await import('./src/modules/notificaciones/index.ts'); await crearEnviadorMensajes(cargarConfig()).enviar('+504XXXXXXXX', { tipo: 'recordatorio', equipo: 'Retroexcavadora', obra: 'Prueba', fechaFin: '2026-12-31' }); console.log('Enviado') })"
   ```

5. Vuelve a `MENSAJES_PROVEEDOR=consola` para no enviar mensajes reales en
   desarrollo.

Las cuentas de prueba creadas en la consola nueva de Twilio usan **Try out
WhatsApp** en lugar del sandbox: la unión es `join twilio-trial` y va a otro
número, que solo envía las plantillas que ofrece Twilio en esa página. Con ese
número, el texto falla con el error 21654 (_ContentSid Required_) aunque estés
dentro de las 24 horas, y un ContentSid que no es de la cuenta falla con el 21655. Hay dos maneras de probar:

- **Texto:** activa el sandbox clásico desde la consola antigua, en
  <https://www.twilio.com/console/sms/whatsapp/sandbox>, y sigue los pasos
  anteriores con el `+14155238886`.
- **Plantilla:** pon en `TWILIO_FROM` el número de Try out WhatsApp y en
  `TWILIO_PLANTILLA_RECORDATORIO` el ContentSid (`HX…`) de una de las plantillas
  de esa página. El mensaje llega con el texto de la plantilla de Twilio, no con
  el de Equitrak.

Todos los errores de la API usan el formato común
`{ "error": { "codigo", "mensaje", "campos"? } }`, definido en `@equitrak/shared`.
`campos` solo aparece en los errores de validación (`codigo: "VALIDACION"`).

### Compilar el frontend

```bash
npm run build
```

## Pruebas con Vitest

Después de instalar las dependencias e iniciar la base con `npm run db:up`, que
necesitan las pruebas del backend, ejecuta toda la suite desde la raíz del proyecto:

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

Las pruebas de React usan React Testing Library y jsdom para verificar los
formularios, navegación, validaciones, teclado, avisos y el envío a la API, con
`fetch` simulado. No es necesario iniciar los servidores para ejecutar las pruebas.

### Pruebas del backend con PostgreSQL

Las pruebas del backend usan Supertest y una base PostgreSQL real (ADR 0010).
Antes de ejecutarlas, inicia la base con `npm run db:up`. Si no está disponible,
la suite se detiene con un mensaje que lo indica.

- Al empezar, la suite aplica las migraciones a la base de pruebas.
- Antes de cada prueba se vacían todas las tablas y se reinician sus contadores
  de id, así el resultado no depende del orden de las pruebas.
- La app de cada prueba se crea con `crearAppDePrueba()` de
  `backend/src/test/base-de-pruebas.ts`, que le pasa la conexión de pruebas.
  Ningún módulo usa una conexión global: `app.ts` les pasa la que recibe.

Por defecto se usa `postgres://equitrak:equitrak@localhost:5433/equitrak_test`.
Para usar otra base, define `TEST_DATABASE_URL`. Su nombre debe terminar en
`_test`, porque las pruebas borran sus datos; si no, la suite se detiene antes
de tocarla. Vitest no lee `backend/.env`, así que la variable se define en la
terminal:

```bash
# Bash
export TEST_DATABASE_URL=postgres://equitrak:equitrak@localhost:5433/otra_test
npm run test:backend
```

```powershell
# PowerShell
$env:TEST_DATABASE_URL = 'postgres://equitrak:equitrak@localhost:5433/otra_test'
npm run test:backend
```

La base debe existir: créala como `equitrak_test` en
[Base de datos](#base-de-datos). `npm test`, `npm run check` y
`npm run coverage` usan la misma variable. En la CI, el job del backend y el de
SonarCloud la definen con su PostgreSQL de servicio.

Las pruebas de `shared` comprueban sus esquemas Zod: el formato de error de la
API y las reglas de los formularios de login y registro.

Los archivos de prueba usan el sufijo `.test.tsx` en el frontend y `.test.ts` en
`shared` y en el backend.

Documentación: [Vitest](https://vitest.dev/guide/) y
[React Testing Library](https://testing-library.com/docs/react-testing-library/intro/).

`npm run typecheck` verifica los tipos de los tres paquetes. `npm run build`
comprueba los tipos del frontend antes de compilar.

### Cobertura

Para medir la cobertura de las pruebas de los tres paquetes, inicia la base de
pruebas (`npm run db:up`) y ejecuta desde la raíz:

```bash
npm run coverage
```

[`vitest.config.ts`](vitest.config.ts) de la raíz ejecuta las suites de `shared`,
`backend` y `frontend` como proyectos de Vitest, cada una con su propia
configuración (jsdom en el frontend; PostgreSQL y archivos en serie en el
backend), y mide la cobertura con `@vitest/coverage-v8`. El resultado se reúne
en `coverage/`:

- `coverage/lcov.info`: cobertura por línea, la que importa SonarCloud.
- `coverage/coverage-summary.json`: porcentajes totales y por archivo.

Ambos archivos se suben al repositorio, con rutas relativas a la raíz; el resto
de `coverage/` se ignora. Regenéralos con `npm run coverage` antes de una
entrega. La terminal muestra la tabla por archivo, y el comando falla si la
cobertura de líneas baja del 60 %.

Se mide `src/` de cada paquete, sin las pruebas, los ayudantes de
`backend/src/test/` y `frontend/src/test/`, ni los scripts de
`backend/src/scripts/`.

## Formato, lint e integración continua

Los comandos siguientes se ejecutan desde la raíz:

| Comando                | Acción                                                             |
| ---------------------- | ------------------------------------------------------------------ |
| `npm run format`       | Aplicar Prettier a todo el proyecto.                               |
| `npm run format:check` | Comprobar el formato sin modificar archivos.                       |
| `npm run lint`         | Revisar JavaScript y TypeScript de todo el proyecto con Oxlint.    |
| `npm run lint:fix`     | Aplicar las correcciones automáticas seguras de Oxlint.            |
| `npm run fix`          | Aplicar las correcciones de lint y después el formato de Prettier. |
| `npm run typecheck`    | Comprobar los tipos de TypeScript de los tres paquetes.            |
| `npm run build`        | Compilar el frontend con Vite.                                     |
| `npm run build:vercel` | Compilar el frontend y generar `.vercel/output` para desplegar.    |
| `npm run check`        | Reproducir la CI: formato, lint, tipos, pruebas y compilación.     |
| `npm run coverage`     | Medir la cobertura de las pruebas de los tres paquetes.            |

Los demás scripts de la raíz son `dev:frontend` y `dev:backend`
([Frontend](#frontend) y [Backend](#backend)), los de la base de datos y los
datos (`db:*` y `seed:*`, en [Base de datos](#base-de-datos)) y los de pruebas
(`test`, `test:shared`, `test:frontend` y `test:backend`, en
[Pruebas con Vitest](#pruebas-con-vitest)). Cada paquete tiene además scripts
que se ejecutan con `--workspace`, por ejemplo
`npm run preview --workspace @equitrak/frontend`:

| Paquete    | Scripts propios                                                                                                                                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend` | `preview` sirve `frontend/dist` compilado; `lint` ejecuta Oxlint solo en el frontend.                                                                                                                                |
| `backend`  | `start` inicia la API sin recarga automática; `build:vercel` genera `.vercel/output` a partir de un `frontend/dist` ya compilado.                                                                                    |
| Los tres   | `test:watch` repite las pruebas al guardar; `typecheck` comprueba solo los tipos del paquete. Para pasar opciones a la herramienta, añádelas tras `--`: `npm run dev --workspace @equitrak/frontend -- --port 5174`. |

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
| `Backend: pruebas`                 | Tipos del backend y pruebas de Vitest y Supertest contra un PostgreSQL de servicio.   |

El workflow [CodeQL](.github/workflows/codeql.yml) analiza la seguridad del
código JavaScript y TypeScript en cada pull request, en cada push a `main` y
cada lunes. Los resultados aparecen en la pestaña **Security → Code scanning**
del repositorio.

La rama `main` está protegida: solo acepta cambios mediante pull request y
cuando los cuatro checks anteriores están en verde.

### SonarCloud

El workflow [SonarCloud](.github/workflows/sonarcloud.yml) analiza la calidad
del código en cada pull request y en cada push a `main`. Ejecuta
`npm run coverage` contra un PostgreSQL de servicio y envía el análisis a
SonarCloud con la cobertura de `coverage/lcov.info`. Los resultados están en
[SonarCloud](https://sonarcloud.io/summary/overall?id=jlopezdev18_Equitrak) y
en los badges del inicio.

| Dato          | Valor                                                  |
| ------------- | ------------------------------------------------------ |
| Organización  | `jlopezdev18`                                          |
| Project key   | `jlopezdev18_Equitrak`                                 |
| Configuración | [`sonar-project.properties`](sonar-project.properties) |

- Se analizan `frontend/src`, `backend/src` y `shared/src`. Los archivos
  `*.test.ts` y `*.test.tsx` y los ayudantes de `src/test/` se analizan como
  pruebas. Quedan fuera los compilados, la salida de Vercel, las migraciones de
  `backend/drizzle/` y las plantillas `equitrak-login.html` y
  `equitrak-register.html`.
- La cobertura excluye lo mismo que `npm run coverage`: los scripts de
  `backend/src/scripts/` no cuentan.
- El análisis automático de SonarCloud está desactivado, porque no importa la
  cobertura: el análisis se hace solo desde GitHub Actions.
- El escaneo usa el secreto `SONAR_TOKEN` del repositorio. Si no existe, como en
  los pull requests desde forks, el workflow genera la cobertura, omite el
  escaneo y termina en verde.
- No es uno de los checks obligatorios de `main`.

## Despliegue en Vercel

Equitrak se despliega en [Vercel](https://vercel.com/) como un solo proyecto, con
la base de datos en Neon (ADR 0014). El frontend se sirve desde el CDN y la API
corre como una función de Node.js 24 bajo `/api`, en el mismo origen. La URL de
producción es https://equitrak-xi.vercel.app.

Cuando la CI pasa en `main`, el workflow [Despliegue](.github/workflows/despliegue.yml):

1. Ejecuta `npm run build:vercel`, que compila el frontend y genera
   `.vercel/output` con el frontend, la API empaquetada por esbuild y las rutas.
2. Aplica las migraciones en Neon con `npm run db:migrate`.
3. Publica la salida con `vercel deploy --prebuilt --prod`.

Vercel no despliega desde Git: `vercel.json` lo desactiva, para que nada llegue
a producción sin pasar la CI. Para revisar la salida en local, ejecuta
`npm run build:vercel` y mira `.vercel/output/`, que Git ignora.

### Recordatorios cada hora

El workflow [Recordatorios](.github/workflows/recordatorios.yml) llama cada hora,
en el minuto 17, a `POST /api/tareas/recordatorios` en producción con la cabecera
`Authorization: Bearer <TAREAS_CLAVE>` (ADR 0017). Vercel no lo hace porque en el
plan gratuito solo ejecuta crons una vez al día (ADR 0014).

- Reintenta tres veces, con 20 segundos entre intentos, los errores de red y las
  respuestas 408, 429 y 5xx. Repetir la tarea no envía mensajes duplicados.
- Si la API responde con un error, el workflow falla y muestra el error de la
  respuesta. Una clave incorrecta da 401.
- El resumen de la ejecución muestra los mensajes enviados y los fallidos. Si
  alguno falla, el workflow queda en verde con un aviso: la siguiente ejecución
  lo reintenta.
- La clave llega a curl por la entrada estándar, y GitHub la oculta en los logs.
- Para lanzarlo a mano: **Actions → Recordatorios → Run workflow**.

GitHub puede retrasar los workflows programados en las horas de más carga, y los
desactiva en un repositorio público tras 60 días sin actividad. En ese caso,
vuelve a activarlo desde **Actions → Recordatorios**.

### Headers de seguridad

Todas las respuestas de producción, del frontend y de la API, llevan estos
headers:

| Header                      | Valor                                 |
| --------------------------- | ------------------------------------- |
| `X-Content-Type-Options`    | `nosniff`                             |
| `X-Frame-Options`           | `DENY`                                |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`     |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` |

El header declarado para la entrega es **`X-Content-Type-Options: nosniff`**.

El archivo de configuración que los define es
[`backend/src/scripts/salida-vercel.ts`](backend/src/scripts/salida-vercel.ts),
en la constante `headersSeguridad`, **no `vercel.json`**. Como el despliegue usa
`vercel deploy --prebuilt`, Vercel no aplica los `headers` de `vercel.json`: solo
lee el `.vercel/output/config.json` que genera ese script. Allí los headers son
la primera regla de `routes` (`src: '^/.*$'` con `continue: true`), así que
cubren los archivos estáticos, el `index.html` de las rutas del frontend y
`/api` ([ADR 0016](docs/adr/0016-rutas-y-headers-en-la-salida-de-vercel.md)). La prueba `salida-vercel.test.ts` comprueba esa regla.

Express no los envía: con una sola fuente no hay valores repetidos ni
divergentes. Por eso no aparecen en `npm run dev:backend` ni en
`npm run dev:frontend`; para verlos en local, genera la salida con
`npm run build:vercel` y abre `.vercel/output/config.json`.

### Ruta privada

La ruta privada para la prueba de control de acceso es **`GET /api/auth/yo`**.
Está protegida con `requiereSesion`: sin cookie de sesión responde `401` con el
cuerpo de error común y sin datos de ninguna cuenta:

```json
{ "error": { "codigo": "NO_AUTENTICADO", "mensaje": "Inicie sesión para continuar." } }
```

Las rutas solo para el admin añaden `requiereRol('admin')`: con una sesión de
otro rol responden `403` con `{ "error": { "codigo": "ACCESO_DENEGADO", ... } }`
y sin datos. No se entrega una ruta del frontend, como `/dashboard`, porque la
SPA responde `200` con `index.html` en todas sus rutas.

Para comprobarlo en producción:

```bash
curl -sI https://equitrak-xi.vercel.app/
curl -sI https://equitrak-xi.vercel.app/api/salud
curl -i https://equitrak-xi.vercel.app/api/auth/yo
```

Los dos primeros muestran `x-content-type-options: nosniff` y el resto de
headers; el tercero, `HTTP/2 401` y el cuerpo `NO_AUTENTICADO`.

### PWA, SEO, login y página no encontrada

El sitio se puede instalar como app y compartir con vista previa. Los archivos
estáticos están en `frontend/public/` y Vite los copia tal cual a la raíz:

| Archivo                               | Contenido                                                                                |
| ------------------------------------- | ---------------------------------------------------------------------------------------- |
| `manifest.webmanifest`                | Nombre, colores, `display: standalone` e íconos de 192 y 512 px, uno `maskable`.         |
| `icon-*.png` y `apple-touch-icon.png` | Íconos PNG de 192, 512 y 512 `maskable`, y el de iOS de 180 px, dibujados desde el logo. |
| `sw.js` y `offline.html`              | Service worker y la página que muestra sin conexión.                                     |
| `og-image.jpg`                        | Imagen de 1200 × 630 para Open Graph y `twitter:card`.                                   |
| `robots.txt`                          | Permite rastrear el sitio y excluye `/api/`.                                             |
| `verificacion.txt`                    | El código de verificación, que también está en la meta `verificacion` de `index.html`.   |

`frontend/index.html` enlaza el manifest, el `apple-touch-icon` y el
`theme-color`, y trae las etiquetas Open Graph y de Twitter con URLs absolutas
de producción.

El service worker solo se registra en producción
(`frontend/src/registerServiceWorker.ts`); su funcionamiento se explica en la
sección siguiente.

Las rutas que no existen muestran «Página no encontrada» con estado `404`. El
`config.json` sirve `index.html` con `200` en las rutas del frontend, y
`404.html` con `404` en cualquier otra. Vite genera `404.html` al compilar: es
`index.html` con la página ya escrita, para quien no ejecuta JavaScript, y React
la sustituye al cargar. Las rutas del frontend están en
`shared/src/rutas-del-frontend.ts`; al añadir una ruta de primer nivel en
`frontend/src/routes.tsx`, añádela también ahí. La prueba
`frontend/src/routes.vercel.test.ts` falla si no coinciden.

### PWA y funcionamiento offline

| Dato                 | Valor                                                             |
| -------------------- | ----------------------------------------------------------------- |
| Service worker       | `frontend/public/sw.js`, servido en `/sw.js`                      |
| Caché                | `equitrak-v2` (constante `CACHE`; `caches.open(CACHE)`)           |
| `start_url`          | `/` (`frontend/public/manifest.webmanifest`), que lleva al login  |
| Estrategia de rutas  | Primero la red (_network first_) para las páginas                 |
| Estrategia de assets | Primero la caché (_cache first_) para `/assets/`, que llevan hash |

**Cómo funciona.** Al instalarse, el service worker descarga el `index.html` de
la SPA (el _shell_), los archivos de `/assets/` que enlaza, `offline.html` y el
logo, y los guarda en `equitrak-v2`. Cada página se pide primero a la red. Como
Vercel responde el mismo `index.html` en todas las rutas de la app, cada
respuesta correcta renueva el shell guardado. Los archivos de `/assets/` salen
de la caché: Vite pone un hash en cada nombre, así que un archivo guardado nunca
queda viejo. Al activarse, borra las cachés de versiones anteriores.

**Qué funciona sin internet:**

- Abrir la app instalada, que entra por `start_url` (`/`) y lleva al login.
- `/login` y `/registro`: se ven completos, y al enviar avisan de que no hay
  conexión sin perder lo escrito.
- `offline.html` en cualquier otra ruta, con «Reintentar».

**Qué no funciona:** el dashboard, los equipos, los clientes, los alquileres,
las facturas, el mantenimiento, el personal y los reportes. Sin conexión
muestran `offline.html`, aunque se hayan visitado antes.

**Por qué la frontera está ahí:** esas vistas necesitan `/api` para todo: la
sesión, los datos y los cambios. Las respuestas de `/api` nunca pasan por el
service worker ni se guardan, por dos razones:

- Son **datos privados de la sesión**: en un equipo compartido, otra persona
  vería los clientes y las facturas de quien usó la app antes.
- Quedarían **viejos sin avisar**: un equipo que parece disponible ya puede
  estar reservado, y una reserva hecha con esos datos chocaría con otra.

Abrir esas rutas con el shell guardado tampoco serviría: la app no podría
comprobar la sesión y mostraría un error. `offline.html` explica qué pasa y
deja reintentar. Trabajar sin conexión, con una cola de cambios que se envía al
volver la red, es la card JOS-28.

**Para cambiar lo guardado,** cambia `CACHE` (`equitrak-v3`, y así) y actualiza
`frontend/src/serviceWorker.test.ts`, que prueba la estrategia con una Cache
Storage simulada, y `frontend/src/pwa.test.ts`, que prueba el manifest.

**Comprobar el sitio en vivo** después de desplegar:

```bash
curl -s https://equitrak-xi.vercel.app/sw.js | grep "const CACHE"
curl -s https://equitrak-xi.vercel.app/manifest.webmanifest | grep start_url
```

El primero muestra `const CACHE = 'equitrak-v2'` y el segundo,
`"start_url": "/"`. En Chrome, DevTools > Application > Service workers y Cache
storage muestran el service worker activo y la caché `equitrak-v2`; con
«Offline» marcado en Network, `/login` abre y `/dashboard` muestra «Sin
conexión».

`/` y `/login` reciben `login.html`, con el formulario de inicio de sesión ya en
el HTML. Al compilar, `vite.config.ts` compila
`frontend/src/features/auth/renderLogin.tsx` para Node, lo renderiza con los
mismos componentes de la app y escribe el resultado dentro de `#root`. React lo
sustituye al cargar. `renderLogin.test.tsx` comprueba que coincide con lo que
React muestra en `/login`.

Al minificar el CSS, Lightning CSS conserva `min-width` y `max-width` en las media
queries, en lugar de reescribirlas como `width<=40rem` (`css.lightningcss` en
`vite.config.ts`).

Para comprobarlo en producción:

```bash
curl -s https://equitrak-xi.vercel.app/manifest.webmanifest
curl -sI https://equitrak-xi.vercel.app/robots.txt
curl -s https://equitrak-xi.vercel.app/verificacion.txt
curl -s -o /dev/null -w '%{http_code}\n' https://equitrak-xi.vercel.app/no-existe
curl -s https://equitrak-xi.vercel.app/login | grep -o 'type="password"'
```

### Configuración inicial

Se hace una sola vez:

1. Crea el proyecto con `npx vercel link` desde la raíz. El comando escribe
   `orgId` y `projectId` en `.vercel/project.json`.
2. En Vercel, en **Settings → Environment Variables**, define `DATABASE_URL`
   para _Production_ con la cadena _pooled_ de Neon (host con `-pooler`) del rol
   `equitrak_api` (ver [Rol de la API](#rol-de-la-api)). Define también
   `NODE_ENV=production`, `MENSAJES_PROVEEDOR=twilio`, `TWILIO_ACCOUNT_SID`,
   `TWILIO_AUTH_TOKEN` (márcala como _Sensitive_) y `TWILIO_FROM`: sin las claves
   de Twilio, la API no arranca en producción. Añade los ContentSid de las
   plantillas cuando Meta las apruebe. Define también `TAREAS_CLAVE`, marcada
   como _Sensitive_, con una clave aleatoria como la que genera
   `node -e "console.log(crypto.randomBytes(32).toString('base64url'))"`: sin
   ella, la API tampoco arranca en producción.
3. En GitHub, en **Settings → Secrets and variables → Actions**, crea estos
   secretos:

| Secreto             | Valor                                                                 |
| ------------------- | --------------------------------------------------------------------- |
| `VERCEL_TOKEN`      | Token creado en **Account Settings → Tokens** de Vercel.              |
| `VERCEL_ORG_ID`     | `orgId` de `.vercel/project.json`.                                    |
| `VERCEL_PROJECT_ID` | `projectId` de `.vercel/project.json`.                                |
| `DATABASE_URL`      | Cadena **directa** de Neon (sin `-pooler`), para aplicar migraciones. |
| `EQUITRAK_URL`      | URL de producción, `https://equitrak-xi.vercel.app`.                  |
| `TAREAS_CLAVE`      | La misma `TAREAS_CLAVE` de Vercel.                                    |

El secreto `DATABASE_URL` de GitHub usa el rol dueño de las tablas, porque las
migraciones crean y cambian tablas. La variable de Vercel usa `equitrak_api`.

Después de crear `EQUITRAK_URL` y `TAREAS_CLAVE`, lanza el workflow
[Recordatorios](#recordatorios-cada-hora) a mano y comprueba que termina en verde.

### Rol de la API

La API inicia sesión con el rol `equitrak_api`, que no tiene `BYPASSRLS`, así que
se le aplican las políticas RLS (ADR 0015). La migración `0007_rol_equitrak_api`
lo crea sin login ni contraseña, para que la contraseña no quede en el
repositorio. Después de que esa migración llegue a Neon, actívalo una sola vez:

1. En el **SQL Editor** de Neon, con el rol dueño, ejecuta esta instrucción. Usa
   una contraseña larga y aleatoria:

   ```sql
   ALTER ROLE equitrak_api WITH LOGIN PASSWORD '<contraseña>';
   ```

   Hazlo en SQL, no desde **Roles** en la consola: los roles creados desde la
   consola son miembros de `neon_superuser`, que tiene `BYPASSRLS`.

2. Copia la cadena _pooled_ del proyecto y cambia su usuario y contraseña por
   `equitrak_api` y la nueva contraseña:
   `postgresql://equitrak_api:<contraseña>@ep-xxxx-pooler.neon.tech/<base>?sslmode=require`.
3. En Vercel, reemplaza `DATABASE_URL` de _Production_ con esa cadena y vuelve a
   desplegar.
4. Comprueba que `GET /api/salud` responde `{"estado":"ok"}`.

Hasta el paso 3, la API sigue usando el rol dueño y funciona igual, pero las
políticas no se le aplican.
