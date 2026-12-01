# PostgreSQL alojado en Neon

**Estado:** aceptada · **Fecha:** 2026-11-19

Los datos son relacionales (equipo, alquiler, cliente, factura) y la regla
central del negocio, que un equipo no se alquile dos veces en fechas que se
solapan, puede garantizarse en la propia base de datos. Se usa **PostgreSQL**,
alojado en el plan gratuito de **Neon**.

## Opciones consideradas

|                | Neon Free                                                          | Supabase Free                                         |
| -------------- | ------------------------------------------------------------------ | ----------------------------------------------------- |
| Almacenamiento | 1 GB por proyecto                                                  | 500 MB por proyecto                                   |
| Sin uso        | Se suspende a los 5 min y despierta sola con la siguiente consulta | Se pausa tras una semana y hay que reactivarla a mano |
| Extras         | Branches para una base de staging                                  | Auth, Storage y API que no se usarían                 |

Se descartaron también **MySQL** y **SQL Server** (sin restricciones de exclusión
por rangos de fechas) y **MongoDB** (los datos son relacionales).

## Consecuencias

Con Supabase, una demo abierta tras una semana sin uso fallaría hasta reactivar
el proyecto; con Neon solo hay una espera breve en la primera consulta. De
Supabase solo se usaría PostgreSQL, así que sus servicios extra no compensan.
Fuentes: [precios de Neon](https://neon.com/pricing),
[precios de Supabase](https://supabase.com/pricing) y
[pausa por inactividad en Supabase](https://supabase.com/kb/faqs/platform/free-project-pausing),
consultadas el 2026-11-19.
