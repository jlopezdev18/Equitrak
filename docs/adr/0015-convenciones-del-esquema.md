# ADR 0015: Convenciones del esquema de la base de datos

**Estado:** aceptada · **Fecha:** 2026-12-03

## Contexto

Los nueve módulos del backend ([ADR 0001](0001-monolito-modular.md)) guardan
sus datos en la misma base de PostgreSQL. Si cada tarjeta decidiera por su
cuenta cómo nombrar las tablas, qué llaves usar o cómo guardar importes y
fechas, el esquema mezclaría criterios y las relaciones entre módulos
dependerían de quién escribió cada tabla.

Además, varias reglas del dominio deben cumplirse aunque el código falle o dos
peticiones lleguen a la vez: el historial de estado no se edita ni se borra
(JOS-45), nada con historial se borra ([ADR 0012](0012-fuera-de-alcance.md)) y
las facturas se numeran sin huecos (JOS-53).

El esquema completo, con su diagrama, está en
[docs/arquitectura/base-de-datos.md](../arquitectura/base-de-datos.md).

## Decisión

- **Nombres:** tablas en español, en plural y en `snake_case` (`lineas_alquiler`);
  columnas en `snake_case` (`fecha_inicio`). En TypeScript se escriben en
  `camelCase` y Drizzle las traduce con su opción `casing: 'snake_case'`.
- **Llaves primarias:** `integer GENERATED ALWAYS AS IDENTITY` en todas las
  tablas. Hay dos excepciones: `sesiones` usa el hash del token y
  `estados_equipo` usa el id del equipo, porque la relación es de uno a uno.
- **Llaves foráneas:** todas las referencias tienen su llave foránea, también
  entre tablas de módulos distintos, con `ON DELETE RESTRICT`. El ADR 0001 sigue
  vigente: un módulo no consulta tablas ajenas. La llave foránea solo protege la
  integridad.
- **Valores fijos:** se guardan en enums de PostgreSQL (`pgEnum`), con los
  valores del [UML](../arquitectura/uml.md).
- **Tipos:**
  - Días completos de alquiler: `date`.
  - Instantes: `timestamptz`.
  - Importes en lempiras: `numeric(12,2)`.
  - Tasas: `numeric(5,4)`.
  - Textos: `text`, con la longitud validada en Zod.
  - Nunca `float` para importes.
- **Auditoría:** todas las tablas llevan `creado_en timestamptz DEFAULT now()`.
  Las acciones del personal guardan quién las hizo (`registrado_por`,
  `emitida_por`, `abierta_por`). Las cancelaciones y anulaciones guardan la
  fecha, el autor y, en las facturas, el motivo. No hay `actualizado_en`: los
  cambios que importan quedan en el historial de estado o en esas columnas.
- **Copias:** se copian los valores que no deben cambiar después, como la tarifa
  diaria en cada línea de alquiler, y la tasa de ISV, los importes y la
  descripción de cada línea en la factura.
- **Reglas en la base:** las reglas que una fila o una tabla pueden comprobar
  solas se escriben como `UNIQUE`, `CHECK`, índices únicos parciales y la
  restricción de exclusión del [ADR 0004](0004-drizzle-y-restriccion-de-solapes.md).
  Las transiciones de estado que dependen de otros módulos quedan en el
  `service`.
- **Seguridad a nivel de fila (RLS):** las tablas que no se editan ni se borran
  tienen RLS habilitada y forzada (`FORCE ROW LEVEL SECURITY`), con una política
  por operación permitida:
  - `historial_estado`, `pagos`, `lineas_factura` y `tasas_isv` solo admiten
    `SELECT` e `INSERT`. Un `UPDATE` o un `DELETE` no afecta ninguna fila.
  - `facturas` admite `SELECT`, `INSERT` y `UPDATE` (para anularla), nunca
    `DELETE`.

- **Rol de la API:** la API se conecta con el rol `equitrak_api`, que no es
  superusuario ni tiene `BYPASSRLS`, así que se le aplican las políticas. Tiene
  `SELECT`, `INSERT`, `UPDATE` y `DELETE` sobre todas las tablas, también las de
  migraciones futuras (`ALTER DEFAULT PRIVILEGES`), pero no `TRUNCATE`, que se
  saltaría las políticas. Las migraciones y los scripts usan el rol dueño de las
  tablas, que sí se salta las políticas: en Neon es miembro de `neon_superuser`,
  que tiene `BYPASSRLS`.
  - La migración crea el rol sin login ni contraseña. En producción se le da una
    sola vez desde el editor SQL de Neon, y el `DATABASE_URL` de Vercel inicia
    sesión con él.
  - El pooler de Neon no admite `SET ROLE`, así que la API no puede cambiar de
    rol después de conectarse: tiene que iniciar sesión como `equitrak_api`.
  - En las pruebas, la API se conecta con el rol de pruebas y asume
    `equitrak_api` con `options: '-c role=equitrak_api'`, que sí funciona en una
    conexión directa.
- **Migraciones:** Drizzle las genera desde el `schema.ts` de cada módulo. La
  restricción de exclusión, `FORCE ROW LEVEL SECURITY` y el rol de la API van en
  migraciones SQL escritas a mano (`drizzle-kit generate --custom`).

### Opciones consideradas

- **UUID como llave primaria:** no revelaría cuántos registros hay, pero alarga
  las URLs y los índices, y el sistema es interno.
- **Texto con `CHECK` en lugar de enums:** cambiar la lista sería más fácil,
  pero el tipo de TypeScript se declararía aparte.
- **Llaves foráneas solo dentro de cada módulo:** los módulos quedarían más
  independientes, pero se podrían guardar referencias a equipos o clientes que
  no existen.
- **Una secuencia para el número de factura:** una transacción fallida consume
  el número y deja huecos.
- **Que la API siga con el rol dueño:** las políticas existirían, pero no se le
  aplicarían, porque ese rol tiene `BYPASSRLS` en Neon y es superusuario en
  local y en la CI.
- **Asumir el rol con `SET ROLE` sin cambiar el `DATABASE_URL`:** el pooler de
  Neon no admite `SET` fuera de una transacción.
- **Políticas por miembro del personal** (`current_setting('app.personal_id')`):
  todo el personal ve los mismos datos, así que no hay filas que separar por
  usuario; los permisos por rol de la aplicación los aplica la API (ADR 0006).

## Consecuencias

**Positivas**

- Todas las tablas siguen las mismas reglas, así que una tarjeta nueva no tiene
  que decidirlas.
- La base rechaza referencias huérfanas, duplicados e importes negativos, venga
  de donde venga la escritura.
- Aunque un error del código lo intente, la API no puede editar el historial ni
  borrar pagos, líneas de factura o facturas.
- La API tiene solo los permisos que necesita: no puede cambiar el esquema,
  crear roles ni vaciar tablas.
- Las facturas y las líneas conservan los valores con que se emitieron aunque
  cambien la tarifa o la tasa de ISV.

**Negativas**

- Quitar un valor de un enum exige recrear el tipo en una migración.
- Las llaves foráneas entre módulos los acoplan en la base: para separar un
  módulo en otro servicio habría que quitarlas.
- Producción necesita dos credenciales: `equitrak_api` en Vercel y el rol dueño
  en GitHub Actions para las migraciones. Activar el rol en Neon es un paso
  manual, descrito en el README.
- El servidor de desarrollo local se conecta con el superusuario de Docker, así
  que allí las políticas no se aplican; las pruebas sí usan `equitrak_api`.
- Con RLS, un `UPDATE` o un `DELETE` prohibido no da error, solo no afecta
  ninguna fila. Las pruebas deben comprobarlo así.
- `TRUNCATE` no está sujeto a RLS. Las pruebas lo usan para vaciar la base, así
  que en producción no debe ejecutarse.
