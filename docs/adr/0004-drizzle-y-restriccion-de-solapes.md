# Drizzle y restricción contra alquileres solapados

**Estado:** aceptada · **Fecha:** 2026-11-19

El backend accede a PostgreSQL con **Drizzle**: el esquema se escribe en
TypeScript, las consultas se parecen a SQL y las migraciones se generan desde el
esquema. La regla de que un equipo no puede estar en dos líneas de alquiler
activas con fechas solapadas se implementa como una **exclusion constraint** de
PostgreSQL (extensión `btree_gist` sobre el equipo y un `daterange` de días
completos), escrita a mano en una migración SQL.

## Opciones consideradas

- **Prisma:** usa su propio lenguaje de esquema y no modela restricciones de
  exclusión.
- **Kysely o SQL con `pg`:** más control, pero los tipos y las migraciones se
  mantienen a mano.
- **Comprobar los solapes solo en el `service`:** dos peticiones simultáneas
  podrían pasar la comprobación a la vez y crear una doble reserva.

## Consecuencias

La restricción solo incluye las líneas reservadas o entregadas; las canceladas o
devueltas no bloquean fechas. El `service` traduce el
error de la restricción a un mensaje de «equipo no disponible en esas fechas».
