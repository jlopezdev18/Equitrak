# Mantenimiento: órdenes de mantenimiento

**Card:** JOS-54; la lista como tarjetas, JOS-80. **Estado:** implementado con
pruebas automatizadas; revisión visual completada (MAN-22, JOS-64, y MAN-35,
JOS-80); pendiente la de las transiciones entre pestañas (MAN-25).

## 1. Objetivo

Una **orden de mantenimiento** registra un trabajo preventivo o correctivo
sobre un equipo, con su descripción, su coste y sus fechas de apertura y
cierre (`CONTEXT.md`). Abrir una orden pasa el equipo a **en mantenimiento**, y
cerrarla lo devuelve a **disponible**. El historial de estado del equipo anota
los dos cambios.

Solo se registran órdenes: el mantenimiento preventivo programado por fecha u
horómetro queda fuera de alcance (ADR 0012).

## 2. Reglas

Las valida `aperturaOrdenSchema` y `cierreOrdenSchema` de
`shared/src/mantenimiento.ts`, que usan los formularios y la API:

- **Abrir** pide el **equipo**, el **tipo** (`correctiva` o `preventiva`) y la
  **descripción** del trabajo (hasta 500 caracteres). La orden se abre con la
  fecha de hoy en Tegucigalpa (`hoyEnTegucigalpa`) y a nombre de quien la abre.
- **Qué equipos reciben una orden:**
  - Uno **disponible**: pasa a en mantenimiento.
  - Uno **en mantenimiento sin orden abierta**, como el que se devuelve con
    daños (JOS-52): recibe la orden **sin cambiar otra vez de estado**, así
    que no se añade nada al historial.
  - Uno **alquilado** o **fuera de servicio** no la recibe (409
    `EQUIPO_NO_DISPONIBLE`). El alquilado vuelve con su devolución y el que
    está fuera de servicio, con su reactivación.
  - **Una sola orden abierta por equipo:** la garantiza el índice único parcial
    `ordenes_una_abierta_por_equipo` (409 `ORDEN_ABIERTA`).
- **Reservas próximas:** se puede abrir una orden sobre un equipo con
  reservas, pero se avisa con la lista de las que puede afectar (ADR 0008). Son
  sus líneas **reservadas que terminan hoy o después**, las mismas que lo
  muestran «reservado», aunque ya hayan empezado sin entregarse. Cada una lleva
  su alquiler, su obra y sus fechas.
- **Cerrar** pide el **coste final**, en lempiras con 2 decimales y de 0 en
  adelante (una garantía puede no costar nada). Acepta comas en los miles
  (`1,250.5` → `1250.50`). La orden se cierra hoy a nombre de quien la cierra,
  y el equipo vuelve a disponible.
  - Si un admin dio de baja el equipo mientras la orden estaba abierta, la
    orden se cierra igual, pero el equipo **sigue fuera de servicio**: cerrar
    una orden no lo reactiva.
- **Ubicación:** abrir y cerrar no cambian la **ubicación declarada** del
  equipo. Si se lleva al taller, el personal la actualiza aparte, desde el
  detalle del equipo.
- **Transacción:** la orden y el cambio de estado del equipo, con su fila del
  historial, se guardan juntos o no se guarda nada. Seguimiento
  (`cambiarEstado`) vuelve a comprobar la transición con el estado del equipo
  bloqueado.
- **Concurrencia:** dos aperturas simultáneas sobre el mismo equipo chocan en el
  índice único: la segunda espera a la primera y responde 409 `ORDEN_ABIERTA`.
  El cierre bloquea la orden (`FOR UPDATE`), así que un segundo cierre
  simultáneo responde 409 `ORDEN_CERRADA`.
- **Coste en pantalla:** siempre en lempiras con 2 decimales y separador de
  miles (`formatearLempiras`): `L 2,500.00`.

**Quién puede abrir y cerrar órdenes:** **cualquier miembro del personal con
sesión**, admin o empleado. Es trabajo operativo, como registrar una entrega o
actualizar la ubicación; solo la baja y la reactivación de un equipo son del
admin (ADR 0006), porque lo sacan del servicio o lo devuelven a él.

## 3. API

Todas las rutas exigen sesión (`requiereSesion`; 401 sin ella). Los errores
siguen el formato común (ADR 0011).

| Método y ruta                                | Cuerpo                            | Respuesta                                      |
| -------------------------------------------- | --------------------------------- | ---------------------------------------------- |
| `GET /api/ordenes-mantenimiento`             |                                   | 200 página de órdenes, o 400 con un filtro     |
| `GET /api/ordenes-mantenimiento/opciones`    |                                   | 200 `{ equipos }` que pueden recibir una orden |
| `POST /api/ordenes-mantenimiento`            | `{ equipoId, tipo, descripcion }` | 201 orden abierta, 400 o 409                   |
| `GET /api/ordenes-mantenimiento/:id`         |                                   | 200 orden, o 404 `NO_ENCONTRADO`               |
| `POST /api/ordenes-mantenimiento/:id/cierre` | `{ costo }`                       | 200 orden cerrada, 400, 404 o 409              |

- La **orden** es `{ id, equipoId, codigoInterno, equipo, tipo, descripcion,
estado, costo, fechaApertura, fechaCierre, abiertaPor, cerradaPor }`. `estado`
  es `abierta` o `cerrada`, y se deduce de `fechaCierre`. `equipo`,
  `abiertaPor` y `cerradaPor` son nombres; `costo` va en lempiras con 2
  decimales, o null mientras no se ha anotado.
- El **detalle** (`GET /:id`, y la respuesta de abrir y cerrar) añade
  `reservasAfectadas: [{ alquilerId, obra, fechaInicio, fechaFin }]`. Se
  calcula al consultarla, así que el aviso sigue a la vista mientras la orden
  está abierta; una orden cerrada la tiene vacía.
- **Lista:** `?pagina=&limite=&estado=&equipo=` responde `{ datos, pagina,
limite, total }`, de la orden abierta más recientemente a la más antigua.
  `estado` es `abierta` o `cerrada` (sin él, todas), `equipo` es el id de un
  equipo y `limite` va de 1 a 100 (20 por defecto).
- **Opciones:** los equipos disponibles y los que están en mantenimiento sin
  orden abierta, ordenados por código interno, como `{ id, codigoInterno,
nombre, estadoFisico }`.

Errores, siempre sin guardar nada:

| Estado | Código                 | Cuándo                                                     | Campo      |
| ------ | ---------------------- | ---------------------------------------------------------- | ---------- |
| 400    | `VALIDACION`           | Un campo no cumple las reglas, o el equipo no existe.      | El campo   |
| 404    | `NO_ENCONTRADO`        | Al cerrar o consultar, la orden no existe o el id no vale. |            |
| 409    | `EQUIPO_NO_DISPONIBLE` | El equipo está alquilado o fuera de servicio.              | `equipoId` |
| 409    | `ORDEN_ABIERTA`        | El equipo ya tiene una orden abierta.                      | `equipoId` |
| 409    | `ORDEN_CERRADA`        | Se intenta cerrar una orden ya cerrada.                    |            |

### Dependencias entre módulos

Mantenimiento usa solo la interfaz pública (`index.ts`) de otros módulos, y
ninguno depende de él ([c4.md](arquitectura/c4.md), ADR 0001):

- **seguimiento:** `obtenerEstadosFisicos` para decidir si el equipo admite la
  orden y en qué ubicación está, y `cambiarEstado`, que recibe la transacción
  de la apertura o el cierre. Seguimiento valida la transición y escribe el
  historial.
- **alquileres:** `reservasProximas(db, equipoId, hoy?)`, nueva en
  `alquileres/reservas-proximas.ts`, para el aviso. Usa la misma regla de
  «reserva futura» que el estado mostrado (ADR 0008).
- **catálogo:** `obtenerEquipo` para comprobar que existe, y `obtenerEquipos` y
  `obtenerTodosLosEquipos` para el código y el nombre de cada equipo.
- **auth:** `nombresDelPersonal` para mostrar quién abrió y cerró cada orden, y
  `requiereSesion` y `cuentaActual` en las rutas.

**Esquema y RLS:** la tabla `ordenes_mantenimiento` ya existía con sus
restricciones (`backend/src/modules/mantenimiento/schema.ts`, migración
`0004`), así que **no hay migración nueva**. No tiene RLS, y el rol
`equitrak_api` tiene `SELECT`, `INSERT` y `UPDATE` sobre ella (`0007`).
`historial_estado` admite el `INSERT` de seguimiento (`0005`). Las pruebas de
las rutas usan ese rol.

## 4. Vistas

Viven en `frontend/src/features/mantenimiento/` y sustituyen la página
provisional de Mantenimiento. Los datos llegan con loaders y las órdenes se
abren y cierran con actions (ADR 0007).

- `/mantenimiento`: la lista, con «Abrir orden».
  - Pestañas «Abiertas», «Cerradas» y «Todas» (`PestanasDeFiltro`, una
    navegación «Estado de las órdenes» con `aria-current="page"` en la
    elegida). La pestaña vive en la URL (`?estado=cerrada`, `?estado=todas`),
    y la paginación la conserva. «Todas» pide la lista sin `estado`, que la API
    responde con las abiertas y las cerradas. Al cambiar de pestaña, el fondo
    de la elegida se desliza y la lista se funde con la otra
    (`<ViewTransition>` de React); paginar no anima nada, y con
    `prefers-reduced-motion: reduce` no hay animación.
  - Una región `status` cuenta las órdenes, o avisa si no hay. Sin órdenes, un
    estado vacío ofrece «Abrir una orden» (abiertas y todas) o «Ver órdenes
    abiertas» (cerradas). La paginación es la compartida (`Paginacion`).
  - Las órdenes son tarjetas (`TarjetaDeOrden`) en una lista con el nombre de
    la pestaña («Órdenes abiertas», «Órdenes cerradas» o «Todas las
    órdenes»), en una rejilla de una columna en el teléfono y de dos o más en
    pantallas anchas. Cada tarjeta es un `article` con su encabezado «Orden
    n.º N», que enlaza al detalle, y muestra:
    - el tipo como badge (Correctiva en naranja, Preventiva en verde) y, en
      «Todas», también el estado (Abierta o Cerrada);
    - el equipo, con su código debajo, y la descripción;
    - los días abierta, contados desde `fechaApertura` hasta hoy en
      Tegucigalpa («Abierta hoy», «Abierta ayer», «Abierta hace 6 días»). Si
      ya se cerró, hasta su cierre («Estuvo abierta 2 días»);
    - la apertura y, en las abiertas, quién la abrió y el coste anotado
      («Sin anotar» si no hay); en las cerradas, el cierre y el coste final;
    - en las abiertas, «Cerrar orden», que lleva al detalle de la orden, donde
      se cierra con su coste final. Su nombre accesible incluye el número
      («Cerrar orden n.º 3»).
  - **Aviso de días abierta:** una orden abierta **más de 7 días**
    (`UMBRAL_DE_DIAS_ABIERTA` en `frontend/src/features/mantenimiento/formato.ts`)
    muestra sus días en rojo, con un icono de aviso en lugar del reloj, y los
    lectores de pantalla oyen «(más de 7 días)». Una semana es lo que dura un
    alquiler típico: pasado ese plazo el equipo ya se ha perdido al menos un
    alquiler y conviene revisar por qué sigue en el taller. En la maqueta, 4
    días no se marcan y 12 sí. Las cerradas no se marcan, porque ya no
    retienen el equipo.
  - Al final de la lista de abiertas y de todas, una tarjeta punteada «Abrir
    orden de mantenimiento» lleva al formulario. En las cerradas no aparece.
  - Quedan fuera las reservas afectadas en cada tarjeta y el resumen superior
    de la maqueta (órdenes abiertas por tipo, coste anotado total y reservas
    afectadas): la lista no trae esos datos, y calcularlos pediría cambiar la
    API.
- `/mantenimiento/nueva`: formulario con react-hook-form y
  `aperturaOrdenSchema`, con migas de pan («Mantenimiento › Abrir orden»).
  - Dos secciones numeradas (JOS-78): «Equipo y tipo de orden», con Equipo
    (solo los que pueden recibir una orden; los que ya están en mantenimiento
    llevan «(en mantenimiento)») y Tipo, y «Trabajo a realizar», con la
    Descripción. Con `?equipo=5`, llega con ese equipo elegido.
  - «Abrir orden» y «Cancelar» van en la barra de acciones fija al pie.
    «Cancelar» vuelve al detalle del equipo si se llegó desde él, o a la
    lista.
  - Los errores, locales o de la API, aparecen junto a su campo y el foco pasa
    al primero; el aviso general va en un `alert`.
  - Al abrir la orden, el aviso «Orden n.º 3 abierta: … queda en
    mantenimiento hasta cerrarla.» lo confirma y se muestra su detalle
    (ver [layout.md](layout.md)).
- `/mantenimiento/:id`: la ficha de la orden, con el equipo enlazado a su
  detalle y el coste en lempiras.
  - Si está abierta y su equipo tiene reservas próximas, la sección «Reservas
    próximas afectadas» las lista, cada una con su alquiler (enlace), su obra y
    sus fechas.
  - Si está abierta, la sección «Cerrar orden» pide el coste final. Al
    cerrarla, el aviso emergente «Orden cerrada: el equipo vuelve a estar
    disponible.», con el enlace «Ver» al equipo, lo confirma y la ficha se
    vuelve a cargar cerrada.
  - Una orden que no existe muestra «Orden no encontrada» dentro del layout.
- **Detalle del equipo** (`/equipos/:id`): la tarjeta «Órdenes de
  mantenimiento» las muestra en una lista compacta (hasta 100, de la más
  reciente a la más antigua): «Orden n.º 3» enlazada a su detalle, el tipo y la
  descripción, las fechas, el estado y el coste. Si el equipo puede recibir una
  orden, la cabecera del detalle ofrece «Abrir orden de mantenimiento» con él
  ya elegido.

## 5. Casos de prueba

Automatizados en `frontend/src/features/mantenimiento/*.test.tsx`,
[EquipoMantenimiento.test.tsx](../frontend/src/features/catalogo/equipos/EquipoMantenimiento.test.tsx)
y, los de la API, en
[apertura.test.ts](../backend/src/modules/mantenimiento/apertura.test.ts),
[cierre.test.ts](../backend/src/modules/mantenimiento/cierre.test.ts),
[ordenes.test.ts](../backend/src/modules/mantenimiento/ordenes.test.ts),
[reservas-proximas.test.ts](../backend/src/modules/alquileres/reservas-proximas.test.ts),
[schema.test.ts](../backend/src/modules/mantenimiento/schema.test.ts) y
[mantenimiento.test.ts](../shared/src/mantenimiento.test.ts).

| ID     | Acción o condición                                                       | Resultado observable                                                                                                       |
| ------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| MAN-01 | Pulsar «Mantenimiento» en la navegación.                                 | Una tarjeta por orden abierta con su equipo, tipo, días abierta, apertura y quién la abrió; «Abiertas» es la actual.       |
| MAN-02 | Pulsar «Cerradas».                                                       | Tarjetas de las cerradas con su apertura, su cierre y el coste `L 2,500.00`, sin «Cerrar orden».                           |
| MAN-03 | Abrir `/mantenimiento` sin órdenes abiertas.                             | «No hay órdenes abiertas.», sin tarjetas, con «Abrir orden» y el estado vacío «Abrir una orden».                           |
| MAN-04 | Pasar a la página siguiente de las cerradas.                             | «Mostrando 1–20 de 45»; «Página 2 de 3», y «Anterior» conserva `?estado=cerrada`.                                          |
| MAN-05 | Abrir el formulario.                                                     | Equipo ofrece los que pueden recibir una orden, con «(en mantenimiento)» si ya lo están; Tipo, los dos.                    |
| MAN-06 | Abrir una orden correctiva para EXC-001.                                 | Se envía el id numérico y la descripción sin espacios externos, y se abre el detalle de la orden.                          |
| MAN-07 | Enviar el formulario vacío.                                              | Cada campo muestra su error, asociado con `aria-describedby`; el foco pasa a Equipo y no se llama a la API.                |
| MAN-08 | La API responde 409 `EQUIPO_NO_DISPONIBLE`.                              | El motivo aparece junto a Equipo, con el foco en él, y el aviso general en un `alert`.                                     |
| MAN-09 | Abrir `/mantenimiento/nueva?equipo=6`.                                   | Equipo llega elegido.                                                                                                      |
| MAN-10 | Abrir el formulario sin equipos que puedan recibir una orden.            | Un aviso lo explica.                                                                                                       |
| MAN-11 | Abrir el detalle de una orden abierta.                                   | Ficha con el equipo enlazado, tipo, «Abierta», apertura y descripción, y el formulario «Cerrar orden».                     |
| MAN-12 | Abrir una orden cuyo equipo tiene dos reservas próximas.                 | «Reservas próximas afectadas» lista cada alquiler (enlace), su obra y sus fechas.                                          |
| MAN-13 | Cerrar la orden con el coste `2,500`.                                    | Se envía `2500.00`, un aviso emergente con «Ver» al equipo y la ficha muestra «Cerrada» y `L 2,500.00`, sin formulario.    |
| MAN-14 | Cerrar sin coste.                                                        | «Por favor, ingrese el coste final.» junto al campo, con el foco, y no se llama a la API.                                  |
| MAN-15 | La API responde 409 `ORDEN_CERRADA`.                                     | El mensaje aparece en un `alert`.                                                                                          |
| MAN-16 | Abrir el detalle de una orden cerrada.                                   | Fechas, quién la abrió y la cerró, y el coste final en lempiras; sin formulario ni aviso.                                  |
| MAN-17 | Abrir una orden que no existe.                                           | «Orden no encontrada» dentro del layout, con «Volver a mantenimiento».                                                     |
| MAN-18 | Abrir el detalle de un equipo con una orden abierta y otra cerrada.      | La lista «Órdenes de mantenimiento» las muestra con sus fechas, su estado y su coste (`L 1,800.50`); no ofrece abrir otra. |
| MAN-19 | Abrir el detalle de un equipo disponible sin órdenes.                    | «Este equipo no tiene órdenes de mantenimiento.» y «Abrir orden de mantenimiento» con él elegido.                          |
| MAN-20 | Abrir un equipo en mantenimiento sin orden abierta (devuelto con daños). | Ofrece «Abrir orden de mantenimiento».                                                                                     |
| MAN-21 | Abrir un equipo alquilado o fuera de servicio.                           | No ofrece abrir una orden.                                                                                                 |
| MAN-23 | Leer las órdenes del equipo con un lector de pantalla.                   | Una sola región «Órdenes de mantenimiento», con una lista del mismo nombre.                                                |
| FRM-04 | Abrir «Abrir orden de mantenimiento», desde la lista o desde un equipo.  | Secciones «Equipo y tipo de orden» y «Trabajo a realizar»; «Cancelar» lleva a la lista o al detalle del equipo.            |
| MAN-24 | Pulsar «Cerradas» desde las abiertas.                                    | El cambio se hace con una transición de vista (`document.startViewTransition`).                                            |
| MAN-26 | Con la fecha simulada, contar los días de una orden.                     | Desde `fechaApertura` hasta hoy en Tegucigalpa (6 días del 7 al 13); en una cerrada, hasta su cierre.                      |
| MAN-27 | Comparar los días con el umbral.                                         | `UMBRAL_DE_DIAS_ABIERTA` es 7: con 7 días no pasa, con 8 sí.                                                               |
| MAN-28 | Ver la tarjeta de una orden abierta.                                     | `article` «Orden n.º 3» con su encabezado enlazado, tipo, equipo, código, descripción, días, apertura y coste.             |
| MAN-29 | Buscar «Cerrar orden» en una tarjeta abierta.                            | «Cerrar orden n.º 3» lleva a `/mantenimiento/3`, donde se cierra con el coste final.                                       |
| MAN-30 | Ver órdenes abiertas hace 7 y 8 días.                                    | Con 7 no hay aviso; con 8, «Abierta hace 8 días (más de 7 días)».                                                          |
| MAN-31 | Ver la tarjeta de una orden cerrada.                                     | «Estuvo abierta 2 días», apertura, cierre y coste final, sin «Cerrar orden» ni aviso.                                      |
| MAN-32 | Ver una tarjeta en «Todas».                                              | Muestra también el estado (Abierta o Cerrada).                                                                             |
| MAN-33 | Pulsar «Todas», paginarla y abrirla sin órdenes.                         | Pide la lista sin `estado`; «Todas las órdenes» con su estado; la paginación conserva `?estado=todas`; «Sin órdenes».      |
| MAN-34 | Ver el final de la lista de abiertas.                                    | La tarjeta punteada «Abrir orden de mantenimiento» lleva a `/mantenimiento/nueva`.                                         |

La API se prueba contra PostgreSQL real, con el rol de la API:

- **Abrir:** 201 con la orden abierta hoy a nombre de quien la abrió. El equipo
  queda en mantenimiento en la misma ubicación (`GET /api/equipos/:id`) y su
  historial anota «Apertura de la orden de mantenimiento n.º N.».
- **Reservas próximas:** con dos reservas futuras y una que ya terminó, la
  orden se abre y `reservasAfectadas` lista las dos, de la que empieza antes a
  la que empieza después, con su alquiler, su obra y sus fechas.
- **Devuelto con daños:** un equipo puesto en mantenimiento con `cambiarEstado`
  recibe la orden (201) sin cambiar de estado ni añadir otra fila al historial.
- 409 `EQUIPO_NO_DISPONIBLE` si el equipo está alquilado o fuera de servicio, y
  409 `ORDEN_ABIERTA` si ya tiene una orden abierta, sin guardar nada.
- 400 con el error de cada campo, y si el equipo no existe.
- **Cerrar:** 200 con la orden cerrada hoy, su coste (`1,250.5` → `1250.50`) y
  quién la cerró. El equipo vuelve a disponible en la misma ubicación y su
  historial anota «Cierre de la orden de mantenimiento n.º N.». Abrir y cerrar
  por la API deja los dos cambios en el historial.
- Cerrar la orden de un equipo dado de baja mientras tanto no lo reactiva.
- 409 `ORDEN_CERRADA`, 400 sin coste o con uno negativo, y 404 con un id
  inexistente o inválido.
- **Transacción:** con la escritura del historial forzada a fallar (un trigger
  de prueba), abrir responde 500 sin dejar la orden, y cerrar responde 500 con
  la orden aún abierta.
- **Concurrencia:** dos aperturas simultáneas responden 201 y 409, con una sola
  orden; dos cierres simultáneos responden 200 y 409, con un solo cambio en el
  historial.
- **Lista y detalle:** orden, filtros por estado y por equipo, paginación, 400
  con un filtro no válido, el detalle con sus reservas afectadas (vacías si
  está cerrada), las opciones del formulario y 401 sin sesión.
- `reservasProximas`: solo las líneas reservadas del equipo que terminan hoy o
  después, con un día fijo y con hoy en Tegucigalpa.

### Revisión visual

| ID     | Comprobación                                                                                  | Resultado esperado                                                                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MAN-22 | Revisar la lista, el formulario, el detalle con el aviso y el cierre en escritorio y a 320px. | Pestañas con objetivos de 44px y la elegida subrayada, tabla con desplazamiento horizontal, aviso de reservas legible, botones a todo el ancho en móvil y foco visible. |
| MAN-25 | Cambiar de pestaña, con y sin `prefers-reduced-motion: reduce`.                               | El fondo de la pestaña elegida se desliza a la nueva y la lista se funde con la otra; con movimiento reducido, cambia sin animación. Paginar no anima nada.             |
| MAN-35 | Revisar las tarjetas de abiertas y de todas a 1440 y 375 px.                                  | Dos columnas en escritorio y una en el teléfono, sin desbordar; días en rojo pasado el umbral; borde de tipo y botón a todo el ancho en el teléfono; foco visible.      |

**Estado de MAN-22:** completado (JOS-64), en Chrome a 1440, 375 y 320 px, con
las órdenes abiertas y cerradas, el formulario con errores, una orden abierta y
una cerrada. En el detalle del equipo, la región de la tabla repetía el nombre
de la sección; ahora se llama «Tabla de órdenes de mantenimiento» (MAN-23).
Desde JOS-78 esas órdenes son una lista compacta, sin tabla.

**Estado de MAN-35:** completado (JOS-80) con Playwright y la API simulada, en
Chromium a 1440 y 375 px, con cinco órdenes abiertas (una de 12 días) y una
cerrada. Ninguna vista desborda la página y el foco de «Cerrar orden» se ve.

**Estado de MAN-25:** pendiente. jsdom no aplica el CSS ni anima las
transiciones, así que las pruebas automatizadas no lo cubren.
