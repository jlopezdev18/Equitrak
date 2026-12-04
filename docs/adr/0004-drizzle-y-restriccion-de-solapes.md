# ADR 0004: Drizzle y restricción contra alquileres solapados

**Estado:** aceptada · **Fecha:** 2026-11-19

## Contexto

El backend necesita acceder a PostgreSQL ([ADR 0003](0003-postgresql-en-neon.md))
con tipos de TypeScript y migraciones versionadas. Además, un equipo no puede
estar en dos líneas de alquiler activas con fechas solapadas. Si esa regla solo
se comprueba en el código, dos peticiones simultáneas pueden pasar la
comprobación a la vez y crear una doble reserva.

## Decisión

- El backend accede a PostgreSQL con **Drizzle**: el esquema se escribe en
  TypeScript, las consultas se parecen a SQL y las migraciones se generan desde
  el esquema.
- La regla contra solapes se implementa como una **exclusion constraint** de
  PostgreSQL (extensión `btree_gist` sobre el equipo y un `daterange` de días
  completos), escrita a mano en una migración SQL.
- La restricción solo incluye las líneas reservadas o entregadas; las canceladas
  o devueltas no bloquean fechas.

### Opciones consideradas

- **Prisma:** usa su propio lenguaje de esquema y no modela restricciones de
  exclusión.
- **Kysely o SQL con `pg`:** más control, pero los tipos y las migraciones se
  mantienen a mano.
- **Comprobar los solapes solo en el `service`:** dos peticiones simultáneas
  podrían crear una doble reserva.

## Consecuencias

**Positivas**

- La base de datos rechaza cualquier doble reserva, venga de donde venga la
  escritura.
- Los tipos de las tablas salen del mismo esquema que genera las migraciones.

**Negativas**

- La restricción no la genera Drizzle: vive en una migración SQL escrita a mano
  que hay que mantener junto al esquema.
- El `service` debe traducir el error de la restricción a un mensaje de «equipo
  no disponible en esas fechas».
- Las pruebas necesitan una PostgreSQL real con `btree_gist`
  ([ADR 0010](0010-pruebas-con-postgresql-real.md)).
