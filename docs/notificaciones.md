# Notificaciones: recordatorios y avisos de vencimiento

**Cards:** JOS-58 y JOS-60. **Estado:** implementado con pruebas automatizadas.
El workflow [Recordatorios](../.github/workflows/recordatorios.yml) llama a la
tarea cada hora en producción (README, «Recordatorios cada hora»).

## 1. Objetivo

El cliente recibe por WhatsApp
([ADR 0017](adr/0017-whatsapp-con-twilio-y-plantillas.md)):

- Un **recordatorio** el día antes de la fecha de fin de cada línea entregada.
- Un **aviso de vencimiento** cuando una línea entregada pasa a estar vencida.

Un workflow de GitHub Actions llama cada hora a `POST /api/tareas/recordatorios`
con una clave secreta. Repetir la llamada no envía dos veces el mismo mensaje.

## 2. Reglas

- **Hoy** es el día en America/Tegucigalpa (`hoyEnTegucigalpa`), aunque el
  servidor corra en UTC. La tarea lo calcula una vez y lo usa para las dos
  listas: a las 23:30 del 12 de marzo en Tegucigalpa, mañana sigue siendo el 13.
- **Recordatorio:** cada línea de `lineasQueVencenManana`, entregada y con la
  fecha de fin mañana.
- **Aviso de vencimiento:** cada línea de `lineasVencidas`, entregada y con la
  fecha de fin antes de hoy. La primera ejecución tras el despliegue avisa de
  todas las líneas vencidas que aún no se han devuelto.
- Las líneas reservadas, canceladas y **devueltas** no reciben ningún mensaje.
- **Sin duplicados:** cada mensaje se registra en `notificaciones_enviadas`
  antes de enviarse, con `INSERT … ON CONFLICT DO NOTHING RETURNING id` sobre la
  clave única (línea, tipo). Si el registro ya existía, no se envía. Una línea
  recibe como máximo un recordatorio y un aviso de vencimiento.
- **Reintento:** si el proveedor falla (`ErrorEnvioMensaje`), el registro se
  borra y la tarea sigue con los demás mensajes; la siguiente ejecución lo
  reintenta. El log anota el tipo, el id de la línea y el detalle del fallo, sin
  el teléfono del cliente. Un error inesperado también borra el registro, pero
  detiene la tarea y responde 500.
- Los mensajes se envían de uno en uno, primero los recordatorios y después los
  avisos, de la línea que termina antes a la que termina después.
- El **texto** de cada mensaje está en `mensaje.ts`, con el nombre del equipo,
  la obra y la fecha de fin en DD/MM/AAAA. En producción se envían las
  plantillas de Meta si están configuradas (ADR 0017).

## 3. API

`POST /api/tareas/recordatorios` no usa la sesión del personal. Exige la
cabecera `Authorization: Bearer <TAREAS_CLAVE>`:

| Condición                                           | Respuesta                                                  |
| --------------------------------------------------- | ---------------------------------------------------------- |
| Sin la cabecera, con otro esquema o sin clave       | 401 `NO_AUTENTICADO`, «La clave de la tarea no es válida.» |
| Clave incorrecta                                    | 401, el mismo error                                        |
| `TAREAS_CLAVE` sin configurar (fuera de producción) | 401 con cualquier clave                                    |
| Clave correcta                                      | 200 `{ "enviados": 2, "fallidos": 0 }`                     |

- `enviados`: mensajes enviados en esta ejecución. `fallidos`: los que el
  proveedor no envió y se reintentarán.
- La clave se compara con `timingSafeEqual` sobre su SHA-256, así que el tiempo
  de respuesta no revela cuántos caracteres coinciden ni su longitud.
- `TAREAS_CLAVE` tiene 32 caracteres como mínimo y es obligatoria en
  producción: sin ella, la API no arranca (README, «Configuración»).

### Dependencias entre módulos

Notificaciones usa la interfaz pública (`index.ts`) de otros módulos y ninguno
depende de él ([c4.md](arquitectura/c4.md), ADR 0001):

- **alquileres:** `lineasQueVencenManana` y `lineasVencidas`, con el cliente,
  el equipo y la obra de cada línea.
- **clientes:** `obtenerClientes`, para el teléfono de todos los clientes en una
  sola consulta.
- **catálogo:** `obtenerEquipos`, para el nombre de los equipos, también en una
  sola consulta.

`app.ts` le pasa la clave y el `EnviadorMensajes` que elige
`crearEnviadorMensajes` según `MENSAJES_PROVEEDOR`: Twilio en producción y la
consola en desarrollo y pruebas.

## 4. Casos de prueba

Automatizados contra PostgreSQL real, con el rol de la API y el enviador de
consola, que guarda cada mensaje con su texto, en
[recordatorios.test.ts](../backend/src/modules/notificaciones/recordatorios.test.ts)
y [routes.test.ts](../backend/src/modules/notificaciones/routes.test.ts):

| ID      | Acción o condición                                                            | Resultado observable                                                                        |
| ------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| NOTI-01 | Llamar sin la cabecera, con otra clave, otro esquema o sin clave.             | 401 `NO_AUTENTICADO` y ningún mensaje.                                                      |
| NOTI-02 | Llamar sin `TAREAS_CLAVE` configurada.                                        | 401 con cualquier clave.                                                                    |
| NOTI-03 | Una línea entregada termina mañana.                                           | Recordatorio al teléfono del cliente con el equipo, la obra y «termina mañana, 13/03/2027». |
| NOTI-04 | Dos líneas entregadas vencidas.                                               | Un aviso de vencimiento por línea, de la más atrasada a la menos.                           |
| NOTI-05 | Líneas devueltas, reservadas, canceladas, o que terminan hoy o pasado mañana. | Ningún mensaje ni registro.                                                                 |
| NOTI-06 | Ejecutar la tarea dos veces seguidas.                                         | La segunda responde `{ enviados: 0 }` y no repite mensajes.                                 |
| NOTI-07 | Una línea con recordatorio pasa a estar vencida.                              | Recibe además su aviso de vencimiento.                                                      |
| NOTI-08 | El proveedor falla en un mensaje.                                             | Los demás se envían, `fallidos: 1`, su registro se borra y la siguiente ejecución lo envía. |
| NOTI-09 | El proveedor falla.                                                           | El log anota el tipo, la línea y el detalle, sin el teléfono.                               |
| NOTI-10 | El enviador lanza un error inesperado.                                        | El registro se borra y el error se propaga.                                                 |
| NOTI-11 | Reloj a las 23:30 del 12 de marzo en Tegucigalpa (13 en UTC).                 | La línea que termina el 13 recibe el recordatorio; la que termina el 12 no está vencida.    |
