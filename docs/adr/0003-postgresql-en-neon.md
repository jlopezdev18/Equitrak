# ADR 0003: PostgreSQL alojado en Neon

**Estado:** aceptada · **Fecha:** 2026-11-19

## Contexto

Los datos de Equitrak son relacionales: equipos, clientes, alquileres, líneas de
alquiler y facturas. La regla central del negocio, que un equipo no se alquile
dos veces en fechas que se solapan, puede garantizarse en la propia base de
datos si el motor admite restricciones sobre rangos de fechas.

La base debe alojarse gratis para la demostración y seguir respondiendo aunque
pase días sin uso.

## Decisión

Se usa **PostgreSQL**, alojado en el plan gratuito de **Neon**.

### Opciones consideradas

|                | Neon Free                                                          | Supabase Free                                         |
| -------------- | ------------------------------------------------------------------ | ----------------------------------------------------- |
| Almacenamiento | 1 GB por proyecto                                                  | 500 MB por proyecto                                   |
| Sin uso        | Se suspende a los 5 min y despierta sola con la siguiente consulta | Se pausa tras una semana y hay que reactivarla a mano |
| Extras         | Branches para una base de staging                                  | Auth, Storage y API que no se usarían                 |

Se descartaron también **MySQL** y **SQL Server** (sin restricciones de exclusión
por rangos de fechas) y **MongoDB** (los datos son relacionales).

Fuentes: [precios de Neon](https://neon.com/pricing),
[precios de Supabase](https://supabase.com/pricing) y
[pausa por inactividad en Supabase](https://supabase.com/kb/faqs/platform/free-project-pausing),
consultadas el 2026-11-19.

## Consecuencias

**Positivas**

- La restricción contra alquileres solapados vive en la base de datos
  ([ADR 0004](0004-drizzle-y-restriccion-de-solapes.md)).
- Una demo abierta tras una semana sin uso funciona; con Supabase fallaría hasta
  reactivar el proyecto a mano.
- En local y en CI se usa la misma PostgreSQL con Docker
  ([ADR 0010](0010-pruebas-con-postgresql-real.md)).

**Negativas**

- La primera consulta tras 5 minutos sin uso espera a que Neon despierte.
- El plan gratuito limita el almacenamiento a 1 GB, suficiente para la
  demostración pero no para años de historial.
