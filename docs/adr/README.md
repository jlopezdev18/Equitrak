# Decisiones de arquitectura (ADR)

Cada ADR registra una decisión difícil de revertir, el problema que la motivó y
lo que implica. La vista general de la arquitectura está en
[docs/arquitectura/c4.md](../arquitectura/c4.md).

| ADR                                                    | Título                                                         | Estado                                              |
| ------------------------------------------------------ | -------------------------------------------------------------- | --------------------------------------------------- |
| [0001](0001-monolito-modular.md)                       | Monolito modular por capas                                     | Aceptada                                            |
| [0002](0002-typescript-y-workspaces.md)                | TypeScript en todo el proyecto y paquete compartido            | Aceptada                                            |
| [0003](0003-postgresql-en-neon.md)                     | PostgreSQL alojado en Neon                                     | Aceptada                                            |
| [0004](0004-drizzle-y-restriccion-de-solapes.md)       | Drizzle y restricción contra alquileres solapados              | Aceptada                                            |
| [0005](0005-despliegue-en-una-sola-url.md)             | Despliegue en una sola URL en Render                           | Sustituida por la 0014                              |
| [0006](0006-sesiones-en-servidor.md)                   | Sesiones en el servidor y cuentas aprobadas por un admin       | Aceptada; el punto Registro, sustituido por la 0018 |
| [0007](0007-react-router-loaders-y-actions.md)         | React Router con loaders y actions                             | Aceptada                                            |
| [0008](0008-estado-fisico-y-reservado-calculado.md)    | Estado físico guardado y «reservado» calculado                 | Aceptada                                            |
| [0009](0009-sms-y-tareas-programadas.md)               | SMS con Twilio y tareas programadas desde GitHub Actions       | Sustituida por la 0017                              |
| [0010](0010-pruebas-con-postgresql-real.md)            | Pruebas de integración contra PostgreSQL real                  | Aceptada                                            |
| [0011](0011-convenciones-de-la-api.md)                 | Convenciones de la API                                         | Aceptada                                            |
| [0012](0012-fuera-de-alcance.md)                       | Fuera de alcance                                               | Aceptada                                            |
| [0013](0013-entrega-y-devolucion-por-linea.md)         | Entrega y devolución por línea de alquiler                     | Aceptada                                            |
| [0014](0014-despliegue-en-vercel.md)                   | Despliegue en Vercel                                           | Aceptada; el punto SPA, sustituido por la 0016      |
| [0015](0015-convenciones-del-esquema.md)               | Convenciones del esquema de la base de datos                   | Aceptada                                            |
| [0016](0016-rutas-y-headers-en-la-salida-de-vercel.md) | Rutas, página 404 y headers en la salida de Vercel             | Aceptada                                            |
| [0017](0017-whatsapp-con-twilio-y-plantillas.md)       | WhatsApp con Twilio, plantillas y tareas programadas           | Aceptada                                            |
| [0018](0018-ingreso-con-correo-o-telefono.md)          | Ingreso con correo o teléfono y empleados creados por un admin | Aceptada                                            |

## Formato

Cada ADR se guarda como `NNNN-slug.md`, con el número siguiente al más alto, y
sigue esta estructura:

```md
# ADR NNNN: Título corto de la decisión

**Estado:** propuesta | aceptada | sustituida por el ADR NNNN · **Fecha:** AAAA-MM-DD

## Contexto

El problema, las restricciones y las fuerzas que obligan a decidir.

## Decisión

Lo que se decidió, en términos concretos.

### Opciones consideradas

Las alternativas descartadas y por qué.

## Consecuencias

**Positivas**

- Lo que se gana.

**Negativas**

- Lo que se pierde, los riesgos y el trabajo que la decisión exige.
```

Un ADR aceptado no se reescribe para cambiar la decisión: se crea uno nuevo que
lo sustituye y se actualiza el estado del anterior.
