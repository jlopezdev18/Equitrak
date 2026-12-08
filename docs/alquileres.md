# Alquileres: reservas

**Cards:** JOS-47 (reserva) y JOS-50 (cancelación). **Estado:** implementado
con pruebas automatizadas; revisión visual pendiente (VIS-10 y VIS-11).

## 1. Objetivo

Un **alquiler** es un acuerdo con un cliente para usar uno o más equipos durante
días completos (`CONTEXT.md`). Cada **línea de alquiler** tiene su equipo, sus
fechas y la tarifa diaria acordada, y se entrega y se devuelve por separado
(ADR 0013). Un alquiler recién creado es una **reserva**: está en estado
`reservado` hasta que se entrega su primera línea.

JOS-47 crea la reserva con una o más líneas y muestra su detalle, y JOS-50 la
cancela (sección 6). La lista de alquileres (JOS-49), el estado «reservado» de
los equipos (JOS-48) y la entrega (JOS-51) llegan con sus cards.

## 2. Reglas

Las valida `reservaSchema` de `shared/src/alquileres.ts`, que usan el formulario
y la API:

- **Cliente**, **obra** (hasta 200 caracteres) y de **1 a 20 líneas**, cada una
  con su **equipo**, su **fecha de inicio** y su **fecha de fin**.
- Las fechas son **días completos en America/Tegucigalpa** (ADR 0011), escritos
  como `AAAA-MM-DD`, y la línea incluye los dos: del 10 al 12 son 3 días.
  - La fecha de fin no puede ser anterior a la de inicio. Una línea de un solo
    día empieza y termina el mismo día.
  - La fecha de inicio no puede ser anterior a hoy en Tegucigalpa
    (`hoyEnTegucigalpa`). Así, un servidor en UTC, como Vercel, no rechaza hoy
    ni acepta ayer por la diferencia de 6 horas.
- El **cliente** debe estar activo: uno inactivo conserva su historial, pero no
  se le crean alquileres (ADR 0012).
- El **equipo** no puede estar fuera de servicio. Sí se puede reservar uno
  alquilado o en mantenimiento para fechas en que vuelva a estar libre
  (ADR 0008). Reservar **no** cambia el estado físico: eso lo hace la entrega.
- **Sin solapes:** un equipo no puede estar en dos líneas reservadas o
  entregadas con algún día en común. Lo garantiza la restricción de exclusión
  `lineas_alquiler_sin_solapes` de la migración `0003` (ADR 0004), también
  entre dos peticiones simultáneas y entre dos líneas de la misma reserva. Las
  líneas canceladas o devueltas no bloquean sus fechas.
- **Tarifa copiada:** cada línea guarda la tarifa diaria vigente de su equipo al
  reservar. Cambiar después la tarifa del equipo no cambia la de la línea
  (ADR 0015).
- **Importes:** el importe de una línea es su tarifa por sus días, y el total
  estimado es la suma de las líneas. Se calculan en centavos enteros
  (`importeDeLinea` y `sumarImportes`), sin `number` con decimales.
- **Estado del alquiler:** no se guarda. `estadoDelAlquiler` lo deduce de sus
  líneas (ADR 0013): `cancelado` si se canceló; `devuelto` cuando vuelven todas;
  `entregado` desde la primera entrega; y `reservado` mientras ninguna se ha
  entregado.

## 3. API

Todas las rutas exigen sesión (`requiereSesion`) y cualquier miembro del
personal las usa. Los errores siguen el formato común (ADR 0011), con la clave
del campo del formulario, como `lineas.1.equipoId` para el equipo de la segunda
línea.

| Método y ruta                  | Cuerpo                                                               | Respuesta                                                |
| ------------------------------ | -------------------------------------------------------------------- | -------------------------------------------------------- |
| `GET /api/alquileres/opciones` |                                                                      | 200 `{ clientes, equipos }`: lo que ofrece el formulario |
| `POST /api/alquileres`         | `{ clienteId, obra, lineas: [{ equipoId, fechaInicio, fechaFin }] }` | 201 alquiler `reservado`, 400 o 409                      |
| `GET /api/alquileres/:id`      |                                                                      | 200 alquiler con sus líneas, o 404 `NO_ENCONTRADO`       |

- `opciones` devuelve los clientes activos ordenados por nombre
  (`{ id, nombre, documento }`) y los equipos que no están fuera de servicio,
  ordenados por código interno (`{ id, codigoInterno, nombre, tarifaDiaria }`).
- El **alquiler** es `{ id, clienteId, cliente, obra, registradoPor, creadoEn,
estado, lineas, total }`, y cada **línea**, `{ id, equipoId, codigoInterno,
equipo, fechaInicio, fechaFin, dias, tarifaDiaria, importe, estado }`.
  `cliente`, `equipo` y `registradoPor` son nombres; los importes van en
  lempiras con 2 decimales.

Errores de `POST /api/alquileres`, siempre sin guardar nada:

| Estado | Código                     | Cuándo                                                 | Campo                   |
| ------ | -------------------------- | ------------------------------------------------------ | ----------------------- |
| 400    | `VALIDACION`               | Un campo no cumple las reglas, o el cliente no existe. | El campo, o `clienteId` |
| 400    | `VALIDACION`               | Un equipo no existe.                                   | `lineas.N.equipoId`     |
| 409    | `CLIENTE_INACTIVO`         | El cliente está inactivo.                              | `clienteId`             |
| 409    | `EQUIPO_FUERA_DE_SERVICIO` | Un equipo está fuera de servicio.                      | `lineas.N.equipoId`     |
| 409    | `EQUIPO_NO_DISPONIBLE`     | Una línea se solapa con otra activa del mismo equipo.  | `lineas.N.equipoId`     |

El servicio inserta el alquiler y sus líneas en una transacción, una línea
tras otra. Si PostgreSQL rechaza una con el código `23P01` de la restricción de
exclusión, la traduce a `EQUIPO_NO_DISPONIBLE` con el índice de esa línea y la
transacción se revierte.

### Dependencias entre módulos

Alquileres usa la interfaz pública (`index.ts`) de otros módulos y ninguno
depende de él ([c4.md](arquitectura/c4.md), ADR 0001):

- **clientes:** `obtenerCliente` para comprobar que existe y está activo, y
  `obtenerClientesActivos` (nueva) para las opciones.
- **catálogo:** `obtenerEquipos` para la tarifa vigente, y
  `obtenerTodosLosEquipos` (nueva) para las opciones.
- **seguimiento:** `obtenerEstadosFisicos` y `equiposConEstado` para descartar
  los equipos fuera de servicio. Seguimiento no depende de alquileres
  (ADR 0008).
- **auth:** `nombresDelPersonal` para mostrar quién registró el alquiler.

## 4. Vistas

Viven en `frontend/src/features/alquileres/` y sustituyen la página provisional
de Alquileres. Los datos llegan con loaders y la reserva se guarda con una
action (ADR 0007).

- `/alquileres`: entrada de la sección con «Nueva reserva». La lista llegará
  con JOS-49.
- `/alquileres/nuevo`: formulario con react-hook-form y `reservaSchema`.
  - Cliente y obra, y las líneas con `useFieldArray`: cada una es un grupo
    «Línea N» con su equipo y sus fechas (`<input type="date">`), y muestra sus
    días y su importe estimado. «Añadir equipo» agrega una línea y pasa el foco
    a su equipo; «Quitar» aparece cuando hay más de una.
  - Solo ofrece los clientes activos y los equipos que no están fuera de
    servicio, con su tarifa diaria. Si no hay, lo avisa.
  - El total estimado es una región `status` que se actualiza al escribir.
  - Los errores, locales o de la API, aparecen junto a su campo y el foco pasa
    al primero. Un `EQUIPO_NO_DISPONIBLE` aparece junto al equipo de esa línea.
  - Al reservar, se abre el detalle.
- `/alquileres/:id`: cliente (enlace a su ficha), obra, estado, quién lo
  registró y cuándo, y la tabla de líneas con el equipo (enlace a su detalle),
  las fechas, los días, la tarifa, el importe y el estado, con el total
  estimado al pie.
- Un alquiler que no existe muestra «Alquiler no encontrado» dentro del layout.
  Si la sesión caducó, la vista pasa a `/login`.

## 5. Casos de prueba

Automatizados en `frontend/src/features/alquileres/*.test.tsx` y, los de la API,
en [routes.test.ts](../backend/src/modules/alquileres/routes.test.ts),
[estado.test.ts](../backend/src/modules/alquileres/estado.test.ts),
[schema.test.ts](../backend/src/modules/alquileres/schema.test.ts) y
[alquileres.test.ts](../shared/src/alquileres.test.ts).

| ID     | Acción o condición                                                | Resultado observable                                                                                               |
| ------ | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| ALQ-01 | Abrir `/alquileres` y pulsar «Nueva reserva».                     | Se abre `/alquileres/nuevo` con el formulario de reserva.                                                          |
| ALQ-02 | Abrir el formulario.                                              | Cliente ofrece solo los activos con su documento; Equipo, los reservables con su tarifa por día.                   |
| ALQ-03 | Reservar dos equipos, uno de 3 días y otro de 1.                  | Cada línea muestra sus días e importe, el total suma `L 15,300.50`, se envían los ids numéricos y abre el detalle. |
| ALQ-04 | Enviar el formulario vacío.                                       | Cada campo muestra su error, asociado con `aria-describedby`; el foco pasa a Cliente y no se llama a la API.       |
| ALQ-05 | Elegir una fecha de fin anterior a la de inicio.                  | «La fecha de fin no puede ser anterior a la de inicio.» junto a esa fecha, con el foco en ella.                    |
| ALQ-06 | La API responde 409 `EQUIPO_NO_DISPONIBLE` para la segunda línea. | El error aparece junto al equipo de la línea 2, con el foco en él, y el aviso general en un `alert`.               |
| ALQ-07 | Añadir una línea y quitar la primera.                             | Queda una línea con el segundo equipo y el total se recalcula; la única línea no tiene «Quitar».                   |
| ALQ-08 | Reservar sin conexión.                                            | Aviso de conexión en un `alert`.                                                                                   |
| ALQ-09 | Abrir el formulario sin clientes activos ni equipos reservables.  | Un aviso para cada caso.                                                                                           |
| ALQ-10 | Abrir el detalle de un alquiler.                                  | Cliente enlazado, obra, estado «Reservado», quién lo registró, tabla de líneas y total estimado.                   |
| ALQ-11 | Abrir un alquiler que no existe.                                  | «Alquiler no encontrado» dentro del layout, con «Volver a alquileres».                                             |

La API se prueba contra PostgreSQL real:

- 201 con el alquiler `reservado`, la tarifa vigente copiada en cada línea, los
  días, los importes y el total; el estado físico del equipo no cambia.
- 400 si la fecha de fin es anterior a la de inicio o la de inicio ya pasó en
  Tegucigalpa, si el cliente no existe o si un equipo no existe.
- 409 `EQUIPO_NO_DISPONIBLE` junto a la línea que se solapa con otra activa, o
  con otra línea de la misma reserva, sin guardar el alquiler ni sus otras
  líneas. El mismo equipo en dos líneas con días distintos se acepta.
- Las líneas canceladas o devueltas no bloquean sus fechas.
- **Concurrencia:** dos peticiones simultáneas con el mismo equipo y las mismas
  fechas responden 201 y 409, y solo queda una línea.
- 409 `EQUIPO_FUERA_DE_SERVICIO` y 409 `CLIENTE_INACTIVO`.
- Cambiar la tarifa del equipo después no cambia la de la línea.
- 404 con un id inexistente o inválido, 401 sin sesión, el estado deducido
  (`entregado` con una línea entregada) y las opciones sin clientes inactivos ni
  equipos fuera de servicio.

### Revisión visual

| ID     | Comprobación                                                           | Resultado esperado                                                                                                                                            |
| ------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VIS-10 | Revisar el formulario de reserva y el detalle en escritorio y a 320px. | Paleta del layout, foco visible, líneas en una fila en escritorio y apiladas en móvil, tabla con desplazamiento horizontal e importes alineados a la derecha. |

**Estado de VIS-10:** pendiente. jsdom no aplica el CSS, así que las pruebas
comprueban el comportamiento pero no la apariencia.

## 6. Cancelación (JOS-50)

El personal cancela una reserva desde su detalle. El alquiler queda
**cancelado** y todas sus líneas, **canceladas**, así que dejan de bloquear sus
fechas y el equipo se puede reservar para esos días. No hay tablas ni
migraciones nuevas: `alquileres` ya tenía `cancelado_en` y `cancelado_por`, con
el check `alquileres_cancelacion_completa` que exige los dos o ninguno.

### Reglas

- **Solo una reserva** se cancela: un alquiler con alguna línea entregada o
  devuelta responde 409 `ALQUILER_CON_ENTREGAS` (ADR 0013), y uno ya cancelado,
  409 `ALQUILER_CANCELADO`. En los dos casos no cambia nada.
- Cualquier miembro del personal con sesión puede cancelar, como reservar.
  `cancelado_por` guarda quién lo hizo y `cancelado_en`, cuándo.
- **Una transacción:** se marca el alquiler y se cancelan todas sus líneas
  juntos. `estadoDelAlquiler` devuelve `cancelado` en cuanto `cancelado_en`
  tiene fecha.
- **Fechas libres:** la restricción `lineas_alquiler_sin_solapes` solo cuenta
  las líneas reservadas o entregadas (ADR 0004), así que una reserva nueva con
  días en común se acepta después de cancelar.
- **Concurrencia:** `cancelarAlquiler` (`cancelacion.ts`) bloquea el alquiler
  (`FOR UPDATE`) y después sus líneas (`FOR UPDATE`), y comprueba las reglas con
  las filas ya bloqueadas. Dos cancelaciones simultáneas responden 200 y 409, y
  si una entrega tiene bloqueada una línea, la cancelación espera a que termine
  y responde 409.
- **Regla para la entrega (JOS-51):** una línea de un alquiler cancelado no se
  entrega (409). La entrega debe bloquear primero el alquiler (`FOR SHARE` o
  `FOR UPDATE`) y después la línea, en el mismo orden que la cancelación para
  no provocar interbloqueos, y rechazarla si `cancelado_en` tiene fecha o la
  línea ya no está reservada.

### API

Exige sesión (401). Los errores siguen el formato común (ADR 0011), sin
`campos`.

| Método y ruta                          | Cuerpo | Respuesta                                                                      |
| -------------------------------------- | ------ | ------------------------------------------------------------------------------ |
| `POST /api/alquileres/:id/cancelacion` |        | 200 alquiler `cancelado` con sus líneas `cancelada`, 404 `NO_ENCONTRADO` o 409 |

| Estado | Código                  | Mensaje                                                        |
| ------ | ----------------------- | -------------------------------------------------------------- |
| 404    | `NO_ENCONTRADO`         | El alquiler no existe. También con un id que no es un entero.  |
| 409    | `ALQUILER_CANCELADO`    | El alquiler ya está cancelado.                                 |
| 409    | `ALQUILER_CON_ENTREGAS` | No se puede cancelar: alguna línea del alquiler ya se entregó. |

### Vistas

En `/alquileres/:id`, debajo de la tabla de líneas, el componente
`CancelarReserva`. Se envía con un fetcher a la action de
`/alquileres/:id/cancelacion`, que no tiene vista propia, sin salir del detalle.

- «Cancelar reserva» solo aparece mientras el alquiler está `reservado`.
- Pulsarlo no llama a la API: muestra la confirmación «Confirmar la
  cancelación», que explica que las líneas quedarán canceladas y sus fechas
  libres, con «Confirmar cancelación» y «Mantener reserva». El foco pasa a
  «Confirmar cancelación»; «Mantener reserva» lo devuelve a «Cancelar reserva».
- Al confirmar, el detalle se vuelve a cargar: el estado pasa a «Cancelado», las
  líneas a «Cancelada», el botón desaparece y una región `role="status"`
  anuncia «Reserva cancelada.».
- Un 409 o la falta de conexión se muestran en un aviso `role="alert"`. Tras un
  409 el detalle también se vuelve a cargar, así que muestra el estado actual
  (por ejemplo, «Entregado») sin el botón.

### Casos de prueba

Automatizados en
[CancelarReserva.test.tsx](../frontend/src/features/alquileres/CancelarReserva.test.tsx)
y, los del backend, en
[cancelacion.test.ts](../backend/src/modules/alquileres/cancelacion.test.ts).

| ID     | Acción o condición                                  | Resultado observable                                                                                     |
| ------ | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| CAN-01 | Pulsar «Cancelar reserva» en un alquiler reservado. | Aparece la confirmación con el número de líneas y el foco en «Confirmar cancelación»; no llama a la API. |
| CAN-02 | Pulsar «Mantener reserva».                          | Se cierra la confirmación y el foco vuelve a «Cancelar reserva»; no llama a la API.                      |
| CAN-03 | Confirmar la cancelación.                           | «Reserva cancelada.» en un `status`, estado «Cancelado», líneas «Cancelada» y sin el botón.              |
| CAN-04 | Abrir un alquiler entregado o cancelado.            | No aparece «Cancelar reserva».                                                                           |
| CAN-05 | La API responde 409 `ALQUILER_CON_ENTREGAS`.        | El mensaje en un `alert`; el detalle muestra «Entregado» y ya no ofrece cancelar.                        |
| CAN-06 | Confirmar sin conexión.                             | El aviso de conexión en un `alert`; el estado sigue «Reservado» y la confirmación queda abierta.         |

Del backend, contra PostgreSQL real y con el rol `equitrak_api`: el 200 con el
alquiler y sus líneas cancelados; `cancelado_en` y `cancelado_por` con el
miembro del personal de la sesión; una reserva solapada que antes respondía 409
y después de cancelar responde 201; el 409 `ALQUILER_CON_ENTREGAS` con una línea
entregada o devuelta, sin cambiar nada; el 409 `ALQUILER_CANCELADO` sin cambiar
quién lo canceló; el 404 con un id inexistente o inválido; el 401 sin sesión;
dos cancelaciones simultáneas (200 y 409); y una cancelación que espera a la
transacción que tiene bloqueada una línea entregándola y responde 409.

`equitrak_api` puede hacer el `UPDATE`: la migración `0007` le concede
`SELECT, INSERT, UPDATE, DELETE` en todas las tablas, y `alquileres` y
`lineas_alquiler` no tienen RLS (`0005` solo la activa en facturación y en el
historial de estado).

### Revisión visual

| ID     | Comprobación                                                          | Resultado esperado                                                                                   |
| ------ | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| VIS-11 | Revisar «Cancelar reserva» y su confirmación en escritorio y a 320px. | Botones en el color de error, salvo «Mantener reserva»; foco visible; botones sin desbordar a 320px. |

**Estado de VIS-11:** pendiente, por el mismo motivo que VIS-10.
