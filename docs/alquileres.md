# Alquileres: reservas y lista

**Cards:** JOS-47 (reserva), JOS-49 (lista y vencidos), JOS-50 (cancelación),
JOS-51 (entrega) y JOS-52 (devolución). **Estado:** implementado con pruebas
automatizadas; revisión visual completada (VIS-10 a VIS-14, JOS-64).

## 1. Objetivo

Un **alquiler** es un acuerdo con un cliente para usar uno o más equipos durante
días completos (`CONTEXT.md`). Cada **línea de alquiler** tiene su equipo, sus
fechas y la tarifa diaria acordada, y se entrega y se devuelve por separado
(ADR 0013). Un alquiler recién creado es una **reserva**: está en estado
`reservado` hasta que se entrega su primera línea.

JOS-47 crea la reserva con una o más líneas y muestra su detalle. JOS-49 lista
los alquileres con su estado, los filtra y marca los **vencidos**. JOS-50 la
cancela (sección 6) y JOS-51 entrega sus líneas (sección 7). El estado
«reservado» de los equipos (JOS-48) se describe en `disponibilidad.md`.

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
- **Alquiler vencido** (`CONTEXT.md`): tiene al menos una línea entregada cuya
  fecha de fin ya pasó sin devolverse, según el día de hoy en America/Tegucigalpa
  (`hoyEnTegucigalpa`). Es una condición, no un estado aparte: un alquiler
  vencido sigue `entregado`. `estaVencido` y `diasDeAtraso` (`estado.ts`) lo
  deducen; una línea que terminó ayer lleva 1 día de atraso, y una que termina
  hoy aún no está vencida.

## 3. API

Todas las rutas exigen sesión (`requiereSesion`) y cualquier miembro del
personal las usa. Los errores siguen el formato común (ADR 0011), con la clave
del campo del formulario, como `lineas.1.equipoId` para el equipo de la segunda
línea.

| Método y ruta                  | Cuerpo                                                               | Respuesta                                                |
| ------------------------------ | -------------------------------------------------------------------- | -------------------------------------------------------- |
| `GET /api/alquileres`          |                                                                      | 200 página de la lista, o 400 si un filtro no es válido  |
| `GET /api/alquileres/clientes` |                                                                      | 200 `[{ id, nombre }]`: el filtro por cliente            |
| `GET /api/alquileres/opciones` |                                                                      | 200 `{ clientes, equipos }`: lo que ofrece el formulario |
| `POST /api/alquileres`         | `{ clienteId, obra, lineas: [{ equipoId, fechaInicio, fechaFin }] }` | 201 alquiler `reservado`, 400 o 409                      |
| `GET /api/alquileres/:id`      |                                                                      | 200 alquiler con sus líneas, o 404 `NO_ENCONTRADO`       |

- `opciones` devuelve los clientes activos ordenados por nombre
  (`{ id, nombre, documento }`) y los equipos que no están fuera de servicio,
  ordenados por código interno (`{ id, codigoInterno, nombre, tarifaDiaria }`).
- El **alquiler** es `{ id, clienteId, cliente, obra, registradoPor, creadoEn,
estado, vencido, lineas, total, factura }`, y cada **línea**, `{ id, equipoId,
codigoInterno, equipo, fechaInicio, fechaFin, dias, tarifaDiaria, importe,
estado, diasDeAtraso, cargoPorRetraso }`. `diasDeAtraso` es 0 si la línea no
  está vencida, y `cargoPorRetraso` es null hasta que la línea se devuelve.
  `factura` es null hasta que se emite con la última devolución (sección 8).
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

### Lista y filtros

`GET /api/alquileres?pagina=&limite=&estado=&cliente=&vencidos=&desde=&hasta=`
responde `{ datos, pagina, limite, total }` (ADR 0011), del alquiler más
reciente al más antiguo. Cada alquiler de `datos` es `{ id, clienteId, cliente,
obra, fechaInicio, fechaFin, estado, vencido, total }`: sus fechas abarcan
todas sus líneas y `total` es el total estimado.

| Parámetro         | Valores                                            | Muestra                                                     |
| ----------------- | -------------------------------------------------- | ----------------------------------------------------------- |
| `pagina`/`limite` | Enteros; `limite` de 1 a 100, 20 por defecto       | Esa página                                                  |
| `estado`          | `reservado`, `entregado`, `devuelto` o `cancelado` | Los alquileres cuyo estado deducido es ese                  |
| `cliente`         | Id del cliente                                     | Los alquileres de ese cliente                               |
| `vencidos`        | `true` o `false`                                   | Solo los vencidos hoy en Tegucigalpa, o solo los que no     |
| `desde`/`hasta`   | `AAAA-MM-DD`; `hasta` no anterior a `desde`        | Los que tienen alguna línea con días en el rango (incluido) |

Los filtros se combinan y se resuelven en la base, así que `total` y la
paginación cuentan solo los alquileres que los cumplen. El filtro de estado
repite en SQL la regla de `estadoDelAlquiler` (`consultas.ts`), y las pruebas
de la lista comprueban que ambos coinciden. Un filtro no válido responde 400
`VALIDACION`; un rango invertido lleva el error en `campos.hasta`.

`GET /api/alquileres/clientes` devuelve los clientes que tienen algún
alquiler, activos o no, ordenados por nombre.

### Interfaz para otros módulos

`backend/src/modules/alquileres/index.ts` exporta, para las notificaciones, los
reportes y el dashboard:

- `lineasVencidas(db, hoy?)`: las líneas entregadas cuya fecha de fin es
  anterior a `hoy` (por defecto, hoy en Tegucigalpa), de la más atrasada a la
  menos, como `{ id, alquilerId, clienteId, equipoId, obra, fechaFin,
diasDeAtraso }`.
- `lineasQueVencenManana(db, hoy?)`: las líneas entregadas cuya fecha de fin es
  el día siguiente a `hoy`, como `{ id, alquilerId, clienteId, equipoId, obra,
fechaFin }`. Son las que reciben el recordatorio (ADR 0017).

Ambas usan el índice `lineas_alquiler_estado_fecha_fin_idx`. Para el trabajo del
día del dashboard (JOS-59, [dashboard.md](dashboard.md)), `agenda.ts` añade:

- `entregasPrevistas(db, desde, hasta)`: las líneas reservadas que empiezan
  entre los dos días, ambos incluidos, de la que empieza antes a la que empieza
  después.
- `devolucionesPrevistas(db, desde, hasta)`: las líneas entregadas que terminan
  entre los dos días, de la que termina antes a la que termina después.

Las dos devuelven `{ id, alquilerId, clienteId, equipoId, obra, fechaInicio,
fechaFin }`; las líneas canceladas y las devueltas no cuentan.

- `diasAlquiladosPorEquipo(db, { desde, hasta }, hoy?)` (JOS-61): `Map` de id
  de equipo a los días del rango, ambos incluidos, en que tenía una línea
  entregada, de la entrega a la devolución o hasta `hoy` si sigue fuera. Las
  líneas reservadas y canceladas no cuentan, y un día compartido por dos líneas
  cuenta una vez. La usa el reporte de utilización ([reportes.md](reportes.md)).

### Dependencias entre módulos

Alquileres usa la interfaz pública (`index.ts`) de otros módulos y ninguno
depende de él ([c4.md](arquitectura/c4.md), ADR 0001):

- **clientes:** `obtenerCliente` para comprobar que existe y está activo,
  `obtenerClientesActivos` para las opciones y `obtenerClientes` (JOS-49) para
  los nombres de la lista y su filtro.
- **catálogo:** `obtenerEquipos` para la tarifa vigente, y
  `obtenerTodosLosEquipos` (nueva) para las opciones.
- **seguimiento:** `obtenerEstadosFisicos` y `equiposConEstado` para descartar
  los equipos fuera de servicio. Seguimiento no depende de alquileres
  (ADR 0008).
- **auth:** `nombresDelPersonal` para mostrar quién registró el alquiler.
- **facturación:** `emitirFactura` al devolver la última línea y
  `facturaDelAlquiler` para el detalle (JOS-53, [facturacion.md](facturacion.md)).

## 4. Vistas

Viven en `frontend/src/features/alquileres/` y sustituyen la página provisional
de Alquileres. Los datos llegan con loaders y la reserva se guarda con una
action (ADR 0007).

- `/alquileres`: la lista, con «Nueva reserva».
  - Filtros con react-hook-form: Estado, Cliente (los que tienen alquileres),
    Desde, Hasta y «Solo vencidos». Viven en la URL: filtrar vuelve a la
    primera página, y la paginación los conserva. Una fecha «Hasta» anterior a
    «Desde» muestra el error junto a ella, con el foco, sin llamar a la API.
    Los filtros aplicados se ven como chips («Cliente: Ana Reyes», «Desde: 1
    dic 2026», «Solo vencidos») que se quitan uno a uno o con «Limpiar
    filtros».
  - Una región `status` cuenta los alquileres, o avisa si aún no hay o si
    ninguno coincide con los filtros. Sin alquileres, un estado vacío ofrece
    «Crear la primera reserva» o «Ver todos los alquileres».
  - La tabla muestra el número (enlace al detalle), el cliente, la obra, las
    fechas, el estado y el total estimado. Un alquiler vencido lleva la marca
    «Vencido» junto a su estado, con texto además del color.
  - La barra de filtros, la tabla y la paginación son los componentes de listas
    de `components/ui` ([layout.md](layout.md), sección 3).
- `/alquileres/nuevo`: formulario con react-hook-form y `reservaSchema`, con
  migas de pan («Alquileres › Nueva reserva»).
  - Dos secciones numeradas (JOS-78): «Cliente y obra» y «Equipos y fechas».
    Las líneas van con `useFieldArray`: cada una es un grupo
    «Línea N» con su equipo y sus fechas (`<input type="date">`), y muestra sus
    días y su importe estimado. «Añadir equipo» agrega una línea y pasa el foco
    a su equipo; «Quitar» aparece cuando hay más de una.
  - Solo ofrece los clientes activos y los equipos que no están fuera de
    servicio, con su tarifa diaria. Si no hay, lo avisa. Con las dos fechas de
    una línea, esa línea solo ofrece los equipos libres en ellas
    ([disponibilidad.md](disponibilidad.md)).
  - Al lado, en escritorio, el resumen («Resumen», un `aside`) lista el equipo,
    los días y el importe de cada línea completa, y el total estimado, una
    región `status` que se actualiza al escribir. En móvil va después de las
    líneas.
  - «Reservar» y «Cancelar» van en la barra de acciones fija al pie.
  - Los errores, locales o de la API, aparecen junto a su campo y el foco pasa
    al primero. Un `EQUIPO_NO_DISPONIBLE` aparece junto al equipo de esa línea.
  - Al reservar, el aviso «Reserva creada: alquiler n.º 12 de …» lo confirma
    y se abre el detalle (ver [layout.md](layout.md)).
- `/alquileres/:id`: cabecera de resumen (JOS-78) con el número, el estado, quién
  lo registró y cuándo, y como datos clave el cliente (enlace a su ficha), la
  obra, el período (del primer día de sus líneas al último) y, si se emitió, la
  factura. Debajo, la tarjeta «Líneas del alquiler» con la tabla con el equipo (enlace a su detalle),
  las fechas, los días, la tarifa, el importe y el estado, con el total
  estimado al pie. Si el alquiler está vencido, su estado lleva la marca
  «Vencido», y cada línea vencida, «Vencida · N días de atraso».
- Un alquiler que no existe muestra «Alquiler no encontrado» dentro del layout.
  Si la sesión caducó, la vista pasa a `/login`.

## 5. Casos de prueba

Automatizados en `frontend/src/features/alquileres/*.test.tsx` y, los de la API,
en [routes.test.ts](../backend/src/modules/alquileres/routes.test.ts),
[estado.test.ts](../backend/src/modules/alquileres/estado.test.ts),
[lista.test.ts](../backend/src/modules/alquileres/lista.test.ts),
[index.test.ts](../backend/src/modules/alquileres/index.test.ts),
[schema.test.ts](../backend/src/modules/alquileres/schema.test.ts) y
[alquileres.test.ts](../shared/src/alquileres.test.ts).

| ID     | Acción o condición                                                | Resultado observable                                                                                                               |
| ------ | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| ALQ-01 | Abrir `/alquileres` y pulsar «Nueva reserva».                     | Se abre `/alquileres/nuevo` con el formulario de reserva.                                                                          |
| ALQ-02 | Abrir el formulario.                                              | Cliente ofrece solo los activos con su documento; Equipo, los reservables con su tarifa por día.                                   |
| ALQ-03 | Reservar dos equipos, uno de 3 días y otro de 1.                  | Cada línea muestra sus días e importe, el total suma `L 15,300.50`, se envían los ids numéricos y abre el detalle.                 |
| ALQ-04 | Enviar el formulario vacío.                                       | Cada campo muestra su error, asociado con `aria-describedby`; el foco pasa a Cliente y no se llama a la API.                       |
| ALQ-05 | Elegir una fecha de fin anterior a la de inicio.                  | «La fecha de fin no puede ser anterior a la de inicio.» junto a esa fecha, con el foco en ella.                                    |
| ALQ-06 | La API responde 409 `EQUIPO_NO_DISPONIBLE` para la segunda línea. | El error aparece junto al equipo de la línea 2, con el foco en él, y el aviso general en un `alert`.                               |
| ALQ-07 | Añadir una línea y quitar la primera.                             | Queda una línea con el segundo equipo y el total se recalcula; la única línea no tiene «Quitar».                                   |
| ALQ-08 | Reservar sin conexión.                                            | Aviso de conexión en un `alert`.                                                                                                   |
| ALQ-09 | Abrir el formulario sin clientes activos ni equipos reservables.  | Un aviso para cada caso.                                                                                                           |
| ALQ-10 | Abrir el detalle de un alquiler.                                  | Cabecera con estado «Reservado», quién lo registró, cliente enlazado, obra y período; tabla de líneas y total estimado.            |
| ALQ-11 | Abrir un alquiler que no existe.                                  | «Alquiler no encontrado» dentro del layout, con «Volver a alquileres».                                                             |
| FRM-03 | Abrir «Nueva reserva» y completar una línea.                      | Secciones «Cliente y obra» y «Equipos y fechas»; el «Resumen» lista la línea y su total; «Reservar» y «Cancelar» en la barra fija. |

Lista de alquileres (JOS-49):

| ID     | Acción o condición                                                 | Resultado observable                                                                                                                  |
| ------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| LIS-01 | Abrir `/alquileres` con un alquiler reservado y otro vencido.      | Número, cliente, obra, fechas, estado y total de cada uno; el vencido lleva «Vencido». El número abre el detalle.                     |
| LIS-02 | Abrir `/alquileres` sin alquileres.                                | «Aún no hay alquileres registrados.», sin tabla, con «Nueva reserva» y «Crear la primera reserva».                                    |
| LIS-03 | Filtrar por estado, cliente y rango de fechas.                     | La URL y la petición llevan los filtros, y los campos los conservan.                                                                  |
| LIS-04 | Marcar «Solo vencidos» y filtrar.                                  | Se pide `?vencidos=true` y solo aparecen los vencidos; sin resultados, «Ningún alquiler coincide…» y «Ver todos los alquileres».      |
| LIS-05 | Poner «Hasta» antes de «Desde».                                    | El error aparece junto a «Hasta», con el foco en él, y no se llama a la API.                                                          |
| LIS-06 | Pasar a la página siguiente con un filtro.                         | «Mostrando 1–20 de 45»; «Página 2 de 3», y la URL conserva el filtro.                                                                 |
| LIS-07 | Abrir el detalle de un alquiler vencido.                           | «Vencido» junto al estado, y «Vencida · 3 días de atraso» en la línea vencida.                                                        |
| LIS-08 | Abrir la lista con los cinco filtros y quitar el chip del cliente. | Un chip por filtro, con el nombre del estado y del cliente y las fechas legibles; quitar uno lo quita de la URL y actualiza la lista. |
| LIS-09 | Pulsar «Limpiar filtros».                                          | La URL queda sin filtros y «Solo vencidos» sin marcar.                                                                                |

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
- **Lista:** un alquiler sin líneas entregadas es `reservado`; desde la
  primera entrega, `entregado`; cuando vuelven todas sus líneas, `devuelto`; y
  si se canceló, `cancelado`. Cada `?estado=` muestra solo los suyos.
- **Vencidos:** con el reloj a las 21:00 del 11 de marzo en Tegucigalpa (ya 12
  en UTC), `?vencidos=true` muestra solo los alquileres con una línea entregada
  que terminó el 10 o antes; no los que terminan el 11, los que no se
  entregaron ni los devueltos. Siguen siendo `entregado`.
- Los filtros por cliente y por rango de fechas (incluidos los extremos), su
  combinación, la paginación y el 400 de cada filtro no válido.
- El detalle marca `vencido` y da los días de atraso de cada línea.
- `lineasVencidas` y `lineasQueVencenManana`, con un día fijo y con hoy en
  Tegucigalpa. Las pruebas preparan las líneas entregadas y devueltas
  directamente en la base, porque la entrega llega con JOS-51.

### Revisión visual

| ID     | Comprobación                                                                 | Resultado esperado                                                                                                                                                                              |
| ------ | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VIS-10 | Revisar el formulario de reserva y el detalle en escritorio y a 320px.       | Paleta del layout, foco visible, líneas en una fila en escritorio y apiladas en móvil, tabla con desplazamiento horizontal e importes alineados a la derecha.                                   |
| VIS-13 | Revisar la lista de alquileres y un detalle vencido en escritorio y a 320px. | Filtros en una columna en móvil y en una fila en escritorio, tabla con desplazamiento horizontal, marca «Vencido» legible con texto y contraste suficiente, y paginación con objetivos de 44px. |

**Estado de VIS-10 y VIS-13:** completado (JOS-64), en Chrome a 1440, 375 y
320 px, con el formulario vacío y con errores, la lista, los vencidos y un
detalle vencido. Sin desbordamiento, foco visible y sin avisos de axe.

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
- **Regla para la entrega (JOS-51, sección 7):** una línea de un alquiler
  cancelado no se entrega (409 `ALQUILER_CANCELADO`). La entrega bloquea primero
  el alquiler (`FOR SHARE`) y después la línea (`FOR UPDATE`), en el mismo orden
  que la cancelación para no provocar interbloqueos.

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
| VIS-12 | Revisar «Cancelar reserva» y su confirmación en escritorio y a 320px. | Botones en el color de error, salvo «Mantener reserva»; foco visible; botones sin desbordar a 320px. |

**Estado de VIS-12:** completado (JOS-64), como VIS-10, con la confirmación
abierta.

## 7. Entrega de una línea

**Card:** JOS-51. La **entrega** es el momento en que el equipo de una línea
sale hacia la obra (`CONTEXT.md`). Cada línea se entrega por separado
(ADR 0013).

### Reglas

- Solo se entrega una línea **reservada** de un alquiler que no está cancelado.
- **Desde el día de inicio de la línea** en Tegucigalpa (`hoyEnTegucigalpa`),
  también si ya pasó. Antes no: esos días no están reservados para el equipo
  ni se cobran. El detalle no ofrece el botón y muestra desde cuándo se puede
  entregar, y la API responde 409 `ENTREGA_ANTICIPADA`.
- El **equipo** debe estar disponible. Uno alquilado en otra línea, en
  mantenimiento o fuera de servicio no se entrega.
- En **una sola transacción**, la línea pasa a `entregada` con la fecha de
  entrega de hoy, y seguimiento (`cambiarEstado`) deja el equipo `alquilado` con
  la obra del alquiler como ubicación declarada. El cambio queda en el historial
  del equipo con la nota «Entrega del alquiler n.º N.» a nombre de quien
  entrega. Si algo falla, no queda nada: ni la línea entregada ni el equipo
  alquilado.
- El alquiler pasa a `entregado` con la primera entrega, porque su estado se
  deduce de las líneas (`estadoDelAlquiler`).
- **Concurrencia:** la transacción bloquea el alquiler (`FOR SHARE`) y la línea
  (`FOR UPDATE`). Dos entregas simultáneas de la misma línea registran una sola,
  y una cancelación simultánea espera a que termine la entrega. Seguimiento
  vuelve a comprobar el estado del equipo con su fila bloqueada.

### API

| Método y ruta                                    | Cuerpo | Respuesta                                      |
| ------------------------------------------------ | ------ | ---------------------------------------------- |
| `POST /api/alquileres/:id/lineas/:linea/entrega` |        | 200 alquiler con la línea entregada, 404 o 409 |

Exige sesión y la usa cualquier miembro del personal. Errores, siempre sin
cambiar nada:

| Estado | Código                 | Cuándo                                                                     |
| ------ | ---------------------- | -------------------------------------------------------------------------- |
| 404    | `NO_ENCONTRADO`        | El alquiler no existe, o la línea no existe o es de otro alquiler.         |
| 409    | `ALQUILER_CANCELADO`   | El alquiler está cancelado.                                                |
| 409    | `LINEA_NO_ENTREGABLE`  | La línea ya se entregó, ya se devolvió o está cancelada.                   |
| 409    | `ENTREGA_ANTICIPADA`   | Aún no es el día de inicio de la línea.                                    |
| 409    | `EQUIPO_NO_ENTREGABLE` | El equipo sigue alquilado, está en mantenimiento o está fuera de servicio. |

Alquileres solo usa de seguimiento `obtenerEstadosFisicos` y `cambiarEstado`,
que reciben la transacción de la entrega. Seguimiento no depende de alquileres.

### Vista

El detalle del alquiler (`/alquileres/:id`) tiene, debajo de la tabla, la
sección «Entregas» con una fila por línea reservada: su equipo y sus fechas, y
«Registrar entrega» desde su día de inicio o, antes, «Se entrega desde el …».
Está fuera de la tabla para que el botón no quede oculto al desplazarla a
320px. Un alquiler cancelado no la muestra.

- «Registrar entrega» pide confirmación, porque el equipo solo vuelve con la
  devolución: «Confirmar entrega» recibe el foco y «Cancelar» lo devuelve al
  botón.
- Al confirmar, el aviso emergente «Entrega registrada: … está alquilado en la
  obra.» lo confirma sin mover el foco (ver [layout.md](layout.md)), y el detalle se vuelve a
  cargar con la línea entregada y el alquiler «Entregado».
- Un rechazo de la API, o la falta de conexión, aparece en un `alert` junto a
  esa línea.

### Casos de prueba

Automatizados en
[Entregas.test.tsx](../frontend/src/features/alquileres/Entregas.test.tsx) y,
los de la API, en
[entrega.test.ts](../backend/src/modules/alquileres/entrega.test.ts).

| ID     | Acción o condición                                                       | Resultado observable                                                                   |
| ------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| ENT-01 | Abrir un alquiler con una línea que empieza hoy y otra dentro de 3 días. | «Registrar entrega» solo en la primera; la segunda muestra «Se entrega desde el …».    |
| ENT-02 | Abrir un alquiler sin líneas reservadas.                                 | «No quedan líneas por entregar.»                                                       |
| ENT-03 | Abrir un alquiler cancelado.                                             | No aparece la sección «Entregas».                                                      |
| ENT-04 | Pulsar «Registrar entrega» y «Confirmar entrega».                        | Aviso en la región `status`, la línea pasa a «Entregada» y el alquiler, a «Entregado». |
| ENT-05 | Pulsar «Registrar entrega» y «Cancelar».                                 | Vuelve el botón, con el foco, y no se llama a la API.                                  |
| ENT-06 | La API responde 409 `EQUIPO_NO_ENTREGABLE`.                              | El mensaje aparece en un `alert` junto a esa línea, que sigue reservada.               |
| ENT-07 | Confirmar la entrega sin conexión.                                       | Aviso de conexión en un `alert` junto a la línea.                                      |

La API se prueba contra PostgreSQL real, con el rol de la API:

- 200 con la línea `entregada`, su fecha de entrega de hoy y el alquiler
  `entregado`, aunque queden otras líneas reservadas. También se entrega una
  línea que empezó antes de hoy.
- El equipo queda `alquilado` en la obra (`GET /api/equipos/:id`) y su historial
  anota el cambio con el miembro del personal de la sesión.
- 409 `LINEA_NO_ENTREGABLE` para una línea cancelada, entregada o devuelta;
  409 `EQUIPO_NO_ENTREGABLE` si el equipo está alquilado, en mantenimiento o
  fuera de servicio; 409 `ALQUILER_CANCELADO`; y 409 `ENTREGA_ANTICIPADA` antes
  del día de inicio.
- 404 si el alquiler o la línea no existen, si la línea es de otro alquiler o
  si los ids no son válidos, y 401 sin sesión.
- **Transacción:** con la escritura del historial forzada a fallar (un trigger
  de prueba), responde 500 y ni la línea queda entregada ni el equipo cambia.
- **Concurrencia:** dos entregas simultáneas de la misma línea responden 200 y
  409, y el historial tiene un solo cambio.

### Revisión visual

| ID     | Comprobación                                                             | Resultado esperado                                                                                       |
| ------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| VIS-11 | Revisar la sección «Entregas» y su confirmación en escritorio y a 320px. | Filas con el equipo y las fechas, botón a todo el ancho en móvil, confirmación resaltada y foco visible. |

**Estado de VIS-11:** completado (JOS-64), como VIS-10, con la confirmación
abierta.

## 8. Devolución de una línea

**Card:** JOS-52. La **devolución** es el momento en que el equipo de una línea
vuelve a la empresa, y el **cargo por retraso** es la tarifa diaria por cada día
de atraso (`CONTEXT.md`). Cada línea se devuelve por separado (ADR 0013), como
en la secuencia de la sección 6 de [uml.md](arquitectura/uml.md).

### Reglas

- Solo se devuelve una línea **entregada**. Su equipo debe figurar como
  alquilado.
- La **fecha de devolución** es hoy en Tegucigalpa (`hoyEnTegucigalpa`). Las
  fechas son días completos, no instantes.
- **Cargo por retraso:** `cargoPorRetraso(linea, fechaDevolucion)` (`estado.ts`)
  multiplica la tarifa diaria copiada en la línea por `diasDeAtraso(linea,
fechaDevolucion)`, la misma función que marca los vencidos. Devolverla
  hasta su fecha de fin, incluido ese día, cuesta L 0.00. Un día después, una
  tarifa; 3 días tarde con L 1,500.00 diarios, L 4,500.00.
- **Condición del equipo:** en buen estado queda **disponible**; con daños, **en
  mantenimiento**. En ambos casos su ubicación declarada pasa a la bodega
  (`UBICACION_BODEGA`).
- En **una sola transacción**, la línea pasa a `devuelta` con su fecha, su cargo
  y la condición (`devuelta_con_danos`), y seguimiento (`cambiarEstado`) cambia
  el estado físico del equipo. El historial anota «Devolución del alquiler n.º
  N en buen estado.» o «… con daños.», seguida de la nota si la hay, a nombre de
  quien recibe el equipo. Si algo falla, la línea sigue entregada y el equipo,
  alquilado en la obra.
- El alquiler pasa a `devuelto` con la última línea, porque su estado se deduce
  de las líneas (`estadoDelAlquiler`).
- **Concurrencia:** la transacción bloquea el alquiler (`FOR SHARE`) y **todas
  sus líneas** (`FOR UPDATE`, en el orden de sus ids, con
  `bloquearLineasDelAlquiler`). Dos devoluciones simultáneas de la misma línea
  registran una sola, y la de otra línea espera y ve la primera ya devuelta.
- **Factura (JOS-53):** si con esta línea todas quedan devueltas, facturación
  emite la factura del alquiler en la misma transacción (`emitirFactura`), con
  el cargo por retraso de cada línea. Si la emisión falla, no se registra la
  devolución. Gracias al bloqueo de todas las líneas, dos devoluciones
  simultáneas de las dos últimas emiten exactamente una
  ([facturacion.md](facturacion.md)).
- **Orden de mantenimiento (JOS-54):** la devolución con daños no la abre. El
  equipo queda en mantenimiento y JOS-54 permite abrirle una orden sin otro
  cambio de estado.

### API

| Método y ruta                                       | Cuerpo                | Respuesta                                          |
| --------------------------------------------------- | --------------------- | -------------------------------------------------- |
| `POST /api/alquileres/:id/lineas/:linea/devolucion` | `{ condicion, nota }` | 200 alquiler con la línea devuelta, 400, 404 o 409 |

`condicion` es `buen_estado` o `con_danos` (`devolucionSchema` en `shared`), y
`nota` es opcional, de hasta 500 caracteres. Exige sesión y la usa cualquier
miembro del personal. El alquiler de la respuesta, como el de
`GET /api/alquileres/:id`, incluye `factura: { id, numero, total }` desde que
se emite con la última devolución, o null antes. Errores, siempre sin cambiar
nada:

| Estado | Código                 | Cuándo                                                                    |
| ------ | ---------------------- | ------------------------------------------------------------------------- |
| 400    | `VALIDACION`           | Falta la condición, no es válida o la nota pasa de 500 caracteres.        |
| 404    | `NO_ENCONTRADO`        | El alquiler no existe, o la línea no existe o es de otro alquiler.        |
| 409    | `LINEA_NO_DEVOLVIBLE`  | La línea aún no se ha entregado, ya se devolvió o está cancelada.         |
| 409    | `EQUIPO_NO_DEVOLVIBLE` | El equipo no figura como alquilado; por ejemplo, un admin lo dio de baja. |

### Vista

Mientras el alquiler está `entregado` o `devuelto`, el detalle tiene, debajo de
«Entregas», la sección «Devoluciones» con una fila por línea entregada: su
equipo, sus fechas y «Registrar devolución». Sin líneas en la obra, dice «No
quedan equipos en la obra.». Sigue a la vista en un alquiler devuelto.

- «Registrar devolución» abre un formulario (react-hook-form con
  `devolucionSchema`) con el foco en la primera condición. Antes de confirmar
  muestra los **días de atraso** y el **cargo por retraso**: el atraso lo
  calcula la API para hoy (`diasDeAtraso` del detalle), así que no depende del
  reloj del navegador.
- «Condición del equipo» es un grupo de opciones sin valor inicial: hay que
  elegir una. Al elegirla se dice dónde quedará el equipo. Sin elegirla, el
  error se asocia al grupo y no se llama a la API.
- Al confirmar, el aviso emergente (ver [layout.md](layout.md)) anuncia «Devolución registrada: … quedó
  disponible (o en mantenimiento) en la bodega. Cargo por retraso: L …», y el
  detalle se vuelve a cargar. En la tabla, una línea devuelta con cargo muestra
  «Cargo por retraso: L …» junto a «Devuelta».
- Con la última línea, el aviso termina en «Se emitió la factura EQ-000001.» y
  lleva el enlace «Ver» a ella; la ficha del alquiler muestra también «Factura»
  con su enlace.
- «Cancelar» cierra el formulario y devuelve el foco al botón. Un rechazo de la
  API aparece en un `alert` junto a esa línea.

### Casos de prueba

Automatizados en
[Devoluciones.test.tsx](../frontend/src/features/alquileres/Devoluciones.test.tsx);
los de la API, en
[devolucion.test.ts](../backend/src/modules/alquileres/devolucion.test.ts), y
los del cálculo, en [estado.test.ts](../backend/src/modules/alquileres/estado.test.ts).

| ID     | Acción o condición                                          | Resultado observable                                                                                       |
| ------ | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| DEV-01 | Abrir un alquiler con una línea entregada y otra reservada. | «Registrar devolución» solo en la entregada.                                                               |
| DEV-02 | Abrir un alquiler reservado.                                | No aparece la sección «Devoluciones».                                                                      |
| DEV-03 | Abrir el formulario de una línea con 3 días de atraso.      | «3 días» de atraso y su cargo; el foco, en «En buen estado».                                               |
| DEV-04 | Abrir el formulario de una línea sin atraso.                | «Sin atraso» y «L 0.00».                                                                                   |
| DEV-05 | Confirmar sin elegir la condición.                          | El error describe el grupo «Condición del equipo», marcado como inválido, y no se llama a la API.          |
| DEV-06 | Elegir «En buen estado» y después «Con daños».              | «… disponible en la bodega.» y después «… en mantenimiento en la bodega.»                                  |
| DEV-07 | Confirmar con daños y una nota.                             | Se envían la condición y la nota, un aviso emergente lo confirma y la línea muestra «Devuelta» y su cargo. |
| DEV-08 | Pulsar «Cancelar».                                          | Se cierra el formulario, el foco vuelve al botón y no se llama a la API.                                   |
| DEV-09 | La API responde 409 `LINEA_NO_DEVOLVIBLE`.                  | El mensaje aparece en un `alert` junto a esa línea.                                                        |
| DEV-10 | Devolver la última línea.                                   | El aviso nombra la factura emitida con «Ver» y la ficha la enlaza ([facturacion.md](facturacion.md)).      |

La API se prueba contra PostgreSQL real, con el rol de la API:

- **Cargo:** L 0.00 al devolver antes o el mismo día de la fecha de fin, y
  L 4,500.00 al devolver 3 días tarde una línea de L 1,500.00 diarios. Las
  pruebas unitarias cubren también un día después y el cambio de mes.
- **Equipo:** en buen estado queda `disponible` en la bodega; con daños, `en_mantenimiento` en la bodega.
- **Historial:** anota el cambio con la condición, la nota y el miembro del
  personal de la sesión.
- **Estado del alquiler:** sigue `entregado` mientras quede otra línea en la
  obra, y pasa a `devuelto` con la última.
- **Rechazos:** 409 `LINEA_NO_DEVOLVIBLE` para una línea reservada, devuelta o
  cancelada; 409 `EQUIPO_NO_DEVOLVIBLE` si el equipo está fuera de servicio;
  400 sin condición; 404 si el alquiler o la línea no existen o los ids no son
  válidos; y 401 sin sesión.
- **Transacción y concurrencia:** con el historial forzado a fallar responde 500
  sin cambiar nada, y dos devoluciones simultáneas responden 200 y 409.
- **Factura:** las pruebas de la emisión al devolver la última línea están en
  [facturacion.md](facturacion.md).

### Revisión visual

| ID     | Comprobación                                                                   | Resultado esperado                                                                                                             |
| ------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| VIS-14 | Revisar «Devoluciones» y su formulario en escritorio y a 320px, con un atraso. | Atraso y cargo legibles, opciones de 44px de alto, nota a todo el ancho, botones sin desbordar y foco visible en cada control. |

**Estado de VIS-14:** completado (JOS-64), como VIS-10, con un atraso, sin
condición elegida y con daños.
