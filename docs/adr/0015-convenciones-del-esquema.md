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
- **Seguridad a nivel de fila (RLS):** con `FORCE ROW LEVEL SECURITY` las
  políticas también se aplican a la API, que se conecta como dueña de las tablas:
  - `historial_estado`, `pagos` y `lineas_factura` solo admiten `SELECT` e
    `INSERT`. Un `UPDATE` o un `DELETE` no afecta ninguna fila.
  - `facturas` admite `SELECT`, `INSERT` y `UPDATE` (para anularla), nunca
    `DELETE`.
- **Migraciones:** Drizzle las genera desde el `schema.ts` de cada módulo. La
  restricción de exclusión y `FORCE ROW LEVEL SECURITY` van en migraciones SQL
  escritas a mano (`drizzle-kit generate --custom`).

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
- **Un rol de base de datos aparte para la API:** separaría mejor los permisos,
  pero cambiaría las credenciales de Vercel y de la CI y complicaría las
  migraciones.

## Consecuencias

**Positivas**

- Todas las tablas siguen las mismas reglas, así que una tarjeta nueva no tiene
  que decidirlas.
- La base rechaza referencias huérfanas, duplicados, importes negativos y
  cambios al historial, venga de donde venga la escritura.
- Las facturas y las líneas conservan los valores con que se emitieron aunque
  cambien la tarifa o la tasa de ISV.

**Negativas**

- Quitar un valor de un enum exige recrear el tipo en una migración.
- Las llaves foráneas entre módulos los acoplan en la base: para separar un
  módulo en otro servicio habría que quitarlas.
- Con RLS, un `UPDATE` o un `DELETE` prohibido no da error, solo no afecta
  ninguna fila. Las pruebas deben comprobarlo así.
- `TRUNCATE` no está sujeto a RLS. Las pruebas lo usan para vaciar la base, así
  que en producción no debe ejecutarse.
