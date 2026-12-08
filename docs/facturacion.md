# Facturación: emisión de facturas y tasa de ISV

**Card:** JOS-53. **Estado:** implementado con pruebas automatizadas; revisión
visual pendiente (FAC-13).

## 1. Objetivo

La **factura** es un comprobante interno, con numeración propia, que la empresa
emite al cliente al registrar la devolución de la última línea de un alquiler
(`CONTEXT.md`). No es una factura fiscal del SAR (ADR 0012). Hay una por
alquiler, e incluye el cargo por retraso de cada línea (ADR 0013). Muestra el
subtotal, el **ISV** y el total.

La tasa de ISV es configurable: la fija el admin, el 15 % rige mientras no fije
otra, y cada factura guarda la tasa con que se emitió (ADR 0012).

Los pagos (JOS-56) y la anulación (JOS-57) quedan para sus cards.

## 2. Reglas

- **Cuándo se emite:** dentro de la transacción que registra la devolución de
  una línea, si con ella **todas** las líneas del alquiler quedan devueltas
  (`estadoDelAlquiler` → `devuelto`). Devolver las anteriores no emite nada. Un
  alquiler con una línea aún reservada tampoco se factura.
- **Importes** (`importesDeFactura` en `facturacion/importes.ts`), en lempiras
  con 2 decimales y calculados con centavos enteros, nunca con coma flotante:
  - **Días de cada línea:** de la fecha de inicio a la de fin, ambas incluidas
    (`diasDeAlquiler`).
  - **Importe de la línea:** días × tarifa diaria + cargo por retraso. La
    tarifa es la que se copió en la línea al reservar.
  - **Subtotal:** la suma de los importes de las líneas.
  - **ISV:** la tasa sobre el subtotal, redondeada al centavo, con el medio
    centavo hacia arriba (`impuestoSobre` en `shared`).
  - **Total:** subtotal + ISV, así que siempre cuadra (`CHECK
(total = subtotal + isv)`).
- **Número:** consecutivo, sin huecos ni repetidos. Lo da el contador
  `numeracion_facturas`, que se incrementa con un upsert dentro de la misma
  transacción: una emisión simultánea espera a que termine la otra, y si la
  emisión falla el número no se gasta. Se muestra como `EQ-000123`
  (`numeroDeFactura`).
- **Copias (ADR 0015):** la factura guarda la tasa de ISV con que se emitió, y
  cada línea guarda su descripción («EXC-001 Excavadora CAT 320»), sus días, su
  tarifa, su cargo y su importe. Cambiar después la tasa, la tarifa o el nombre
  del equipo no la modifica.
- **Fecha y autor:** la fecha de emisión es hoy en Tegucigalpa, y la factura
  queda a nombre de quien registró la última devolución.
- **Transacción:** si la emisión falla, no se registra la devolución: la línea
  sigue entregada y el equipo, alquilado.
- **Concurrencia:** la devolución bloquea todas las líneas del alquiler, en el
  orden de sus ids, antes de comprobar nada. Si las dos últimas líneas se
  devuelven a la vez, la segunda espera a la primera y la ve ya devuelta, así
  que se emite exactamente una factura, nunca dos ni ninguna. Además,
  `facturas.alquiler_id` y `lineas_factura.linea_alquiler_id` son `UNIQUE`.

### Tasa de ISV

- Cada tasa que fija el admin **añade una fila** a `tasas_isv`, con quién la
  fijó y cuándo. La tabla solo admite `SELECT` e `INSERT` (RLS forzada, como el
  historial), así que el cambio de tasa queda como historial.
- La **vigente** es la última fila. Sin ninguna, rige el **15 %**
  (`TASA_ISV_POR_DEFECTO`).
- El formulario la pide como **porcentaje**, de 0 a 100 y con hasta 2 decimales
  (`15`, `15.5`). La API la guarda como tasa con 4 decimales (`0.1500`,
  `numeric(5,4)`), con `tasaIsvSchema` de `shared/src/facturas.ts`.
- Solo el **admin** la fija. Todo el personal con sesión puede consultarla.

**Quién ve las facturas:** cualquier miembro del personal con sesión. Ninguna
ruta las crea: solo se emiten al registrar una devolución.

## 3. API

Todas las rutas exigen sesión (`requiereSesion`; 401 sin ella). Los errores
siguen el formato común (ADR 0011).

| Método y ruta                 | Cuerpo           | Respuesta                                     |
| ----------------------------- | ---------------- | --------------------------------------------- |
| `GET /api/facturas`           |                  | 200 página de facturas, o 400 con un filtro   |
| `GET /api/facturas/:id`       |                  | 200 factura con sus líneas, o 404             |
| `GET /api/tasas-isv/vigente`  |                  | 200 `{ tasa, registradaEn, registradaPor }`   |
| `POST /api/tasas-isv` (admin) | `{ porcentaje }` | 201 tasa vigente, 400 o 403 `ACCESO_DENEGADO` |

- **Lista:** `?pagina=&limite=` responde `{ datos, pagina, limite, total }`, de
  la factura de mayor número a la de menor, y `limite` va de 1 a 100 (20 por
  defecto). Cada factura es `{ id, numero, alquilerId, clienteId, cliente,
fechaEmision, total, anulada }`.
- **Detalle:** añade `documentoCliente`, `direccionCliente`, `subtotal`,
  `tasaIsv`, `isv`, `emitidaPor` (nombre), `motivoAnulacion` y `lineas: [{ id,
descripcion, dias, tarifaDiaria, cargoPorRetraso, importe }]`. Un id
  inexistente o que no es un entero positivo responde 404 `NO_ENCONTRADO`.
- **Tasa vigente:** `registradaEn` y `registradaPor` son null mientras rige la
  del 15 % por defecto.
- **Devolución:** `POST /api/alquileres/:id/lineas/:linea/devolucion` y
  `GET /api/alquileres/:id` incluyen `factura: { id, numero, total }`, o null
  mientras no se ha emitido ([alquileres.md](alquileres.md), sección 8).

### Interfaz para otros módulos

`facturacion/index.ts` exporta:

- `emitirFactura(tx, alquiler, lineas, emitidaPor)`: la llama alquileres dentro
  de la transacción de la última devolución. Recibe el alquiler (`{ id,
clienteId }`) y sus líneas devueltas (`{ lineaAlquilerId, descripcion,
fechaInicio, fechaFin, tarifaDiaria, cargoPorRetraso }`), y devuelve `{ id,
numero, total }`.
- `facturaDelAlquiler(db, alquilerId)`: la factura del alquiler, o null, para su
  detalle.

### Dependencias entre módulos

Facturación usa solo la interfaz pública de otros módulos
([c4.md](arquitectura/c4.md), ADR 0001):

- **clientes:** `obtenerCliente` y `obtenerClientes`, para el nombre, el
  documento y la dirección del cliente.
- **auth:** `nombresDelPersonal`, para quién emitió cada factura y quién fijó
  la tasa, y `requiereSesion`, `requiereRol` y `cuentaActual` en las rutas.

Alquileres depende de facturación (`emitirFactura` y `facturaDelAlquiler`) y le
pasa la descripción de cada línea con el código y el nombre que da catálogo.
Facturación no importa alquileres, así que no hay ciclo.

**Esquema y RLS:** `facturas`, `lineas_factura` y `numeracion_facturas` ya
existían (migración `0004`). Esta card añade `tasas_isv` (migración `0008`) y
fuerza su RLS (`0009`, escrita a mano). El rol `equitrak_api` recibe los
permisos de la tabla nueva por los privilegios por defecto de `0007`.

## 4. Vistas

Viven en `frontend/src/features/facturacion/` y sustituyen la página
provisional de Facturas (ADR 0007).

- `/facturas`: la lista.
  - Una región `status` cuenta las facturas o explica que se emiten al devolver
    la última línea de un alquiler.
  - La tabla muestra el número (enlace al detalle), la emisión, el cliente, el
    alquiler (enlace), el total y «Vigente» o «Anulada».
  - Paginación con la página en la URL (`?pagina=2`).
  - El admin ve el enlace «Tasa de ISV».
- `/facturas/:id`: el comprobante.
  - Ficha con el cliente, su documento y su dirección, la fecha de emisión, el
    alquiler (enlace), quién la emitió y el estado (y el motivo si se anuló).
  - Tabla «Detalle de la factura» con cada línea (equipo, días, tarifa diaria,
    cargo por retraso e importe) y, al pie, el subtotal, «ISV (15 %)» con la
    tasa con que se emitió, y el total.
  - **Versión imprimible:** «Imprimir» abre el diálogo de impresión del
    navegador (`window.print()`). Al imprimir se ocultan la cabecera, la
    navegación y los controles, y el comprobante queda en blanco y negro.
  - Una factura que no existe muestra «Factura no encontrada» dentro del layout.
- `/facturas/tasa-isv` (solo el admin; un empleado ve «Acceso denegado»): la
  tasa vigente («Tasa vigente: 15 %, la tasa por defecto.» o «… fijada por Luis
  Mejía el 7 dic 2026.») y el formulario «Nueva tasa de ISV» (react-hook-form
  con `tasaIsvSchema`). El campo empieza con la tasa vigente. Al guardar, una
  región `status` lo confirma y la vista se vuelve a cargar.
- **Detalle del alquiler:** su ficha enlaza la factura («Factura EQ-000001»).
  La sección «Devoluciones» sigue a la vista en un alquiler devuelto, con «No
  quedan equipos en la obra.», para que se anuncie el aviso de la última
  devolución, que termina en «Se emitió la factura EQ-000001.».

## 5. Casos de prueba

Automatizados en `frontend/src/features/facturacion/*.test.tsx` y
[Devoluciones.test.tsx](../frontend/src/features/alquileres/Devoluciones.test.tsx)
(DEV-10); los de la API, en
[emision.test.ts](../backend/src/modules/facturacion/emision.test.ts),
[facturas.test.ts](../backend/src/modules/facturacion/facturas.test.ts),
[tasa-isv.test.ts](../backend/src/modules/facturacion/tasa-isv.test.ts),
[devolucion.test.ts](../backend/src/modules/alquileres/devolucion.test.ts) y
[schema.test.ts](../backend/src/modules/facturacion/schema.test.ts), y los del
cálculo, en [importes.test.ts](../backend/src/modules/facturacion/importes.test.ts)
y [facturas.test.ts](../shared/src/facturas.test.ts).

| ID     | Acción o condición                                       | Resultado observable                                                                                         |
| ------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| FAC-01 | Abrir `/facturas` con una factura vigente y una anulada. | «2 facturas»; cada fila con su número (enlace), emisión, cliente, alquiler (enlace), total y estado.         |
| FAC-02 | Abrir `/facturas` sin facturas.                          | Explica que se emiten al devolver la última línea de un alquiler, sin tabla.                                 |
| FAC-03 | Pulsar «Siguiente».                                      | «Página 2 de 2» y `?pagina=2` en la URL.                                                                     |
| FAC-04 | Abrir `/facturas` como admin y como empleado.            | El admin ve «Tasa de ISV»; el empleado no.                                                                   |
| FAC-05 | Abrir el detalle de una factura.                         | Ficha del cliente y del alquiler; cada línea con días, tarifa, cargo e importe; subtotal, ISV (15 %), total. |
| FAC-06 | Pulsar «Imprimir».                                       | Se abre el diálogo de impresión del navegador.                                                               |
| FAC-07 | Abrir una factura anulada.                               | Estado «Anulada» y el motivo.                                                                                |
| FAC-08 | Abrir una factura que no existe.                         | «Factura no encontrada» con «Volver a facturas».                                                             |
| FAC-09 | Como admin, cambiar la tasa de 15 a 18.                  | Se envía `{ porcentaje: '18' }`, el aviso va en `status` y la tasa vigente pasa a 18 %.                      |
| FAC-10 | Escribir 120 y guardar.                                  | El error describe el campo, marcado como inválido, y no se llama a la API.                                   |
| FAC-11 | La API rechaza la tasa.                                  | El aviso va en un `alert` y el error de la API, junto al campo.                                              |
| FAC-12 | Un empleado abre `/facturas/tasa-isv`.                   | «Acceso denegado».                                                                                           |
| DEV-10 | Devolver la última línea de un alquiler.                 | El aviso termina en «Se emitió la factura EQ-000001.» y la ficha del alquiler enlaza la factura.             |

La API y el cálculo se prueban contra PostgreSQL real, con el rol de la API:

- **Cálculo:** días con ambas fechas incluidas, importe por línea, subtotal,
  ISV redondeado a 2 decimales (`0.10` → `0.02`, `0.03` → `0.00`, `33.33` →
  `5.00`) y total que cuadra; tasas de 0 %, 15 %, 18 % y 100 %; importes
  grandes sin perder centavos.
- **Emisión:** guarda la factura con el número `EQ-000001`, la fecha de hoy, la
  tasa vigente y quién la emitió, y una copia de cada línea. Usa la última tasa
  fijada; cambiar la tasa después no la modifica; numera de forma consecutiva;
  y si la transacción falla no queda la factura ni se gasta el número.
- **Devolución:** devolver la única línea emite la factura y la incluye en la
  respuesta; con dos líneas, la primera no emite ninguna y la última emite
  exactamente una con las dos, cada una con su cargo por retraso; una línea aún
  reservada impide la factura; el detalle del alquiler la muestra.
- **Concurrencia:** dos devoluciones simultáneas de las dos últimas líneas
  emiten una sola factura con las dos líneas, y cuatro devoluciones
  simultáneas de alquileres distintos reciben `EQ-000001` a `EQ-000004`.
- **Transacción:** con la escritura de la factura forzada a fallar (un trigger
  de prueba), la devolución responde 500 y la línea sigue entregada.
- **Lista y detalle:** orden por número, paginación, 400 con un límite mayor
  que 100, la marca de anulada, el detalle con el cliente y sus líneas, 404 con
  un id inexistente o inválido, y 401 sin sesión.
- **Tasa:** el 15 % por defecto, la última tasa fijada con su fecha y su autor,
  201 al fijarla como admin, 403 para un empleado, 400 junto a `porcentaje` y
  401 sin sesión. El esquema de `shared` convierte `15`, `15.5`, `7.25`, `0` y
  `100` y rechaza el vacío, más de 100, un negativo, 3 decimales y el signo `%`.
- **Esquema y RLS:** `tasas_isv` rechaza una tasa negativa o mayor que 1, y la
  API la lee y la añade, pero no la edita ni la borra.

### Revisión visual

| ID     | Comprobación                                                                                                  | Resultado esperado                                                                                                                                              |
| ------ | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FAC-13 | Revisar la lista, el detalle, su vista previa de impresión y la tasa de ISV en escritorio y a 320px de ancho. | Tablas con desplazamiento horizontal, importes alineados a la derecha, foco visible, y al imprimir solo el comprobante, sin cabecera ni controles, en una hoja. |

**Estado de FAC-13:** pendiente. jsdom no aplica el CSS ni imprime, así que las
pruebas automatizadas no lo cubren.
