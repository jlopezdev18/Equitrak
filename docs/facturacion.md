# Facturación: emisión de facturas y tasa de ISV

**Card:** JOS-53, y JOS-57 para la anulación (sección 7). **Estado:**
implementado con pruebas automatizadas; revisión visual completada (FAC-13 y
ANU-08, JOS-64).

## 1. Objetivo

La **factura** es un comprobante interno, con numeración propia, que la empresa
emite al cliente al registrar la devolución de la última línea de un alquiler
(`CONTEXT.md`). No es una factura fiscal del SAR (ADR 0012). Hay una por
alquiler, e incluye el cargo por retraso de cada línea (ADR 0013). Muestra el
subtotal, el **ISV** y el total.

La tasa de ISV es configurable: la fija el admin, el 15 % rige mientras no fije
otra, y cada factura guarda la tasa con que se emitió (ADR 0012).

Los pagos parciales (JOS-56) se describen en la [sección 6](#6-pagos-parciales-jos-56),
y la anulación (JOS-57), en la [sección 7](#7-anulación-jos-57). La lista con el
cobro de cada factura y el detalle como documento (JOS-79) están en la
[sección 4](#4-vistas) y en las vistas de la sección 6.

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
fechaEmision, total, anulada, saldo, pagada }`. `?pago=pagada|pendiente`
  filtra por su pago (sección 6).
- **Detalle:** añade `documentoCliente`, `direccionCliente`, `subtotal`,
  `tasaIsv`, `isv`, `emitidaPor` (nombre), `motivoAnulacion`, `anulacion`
  (sección 7), `lineas: [{ id, descripcion, dias, tarifaDiaria,
cargoPorRetraso, importe }]` y `pagos` (sección 6). Un id inexistente o que no es un entero positivo responde 404
  `NO_ENCONTRADO`.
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

- `/facturas`: la lista, con el encabezado compartido (`PageHeader`) y la
  frase «Se emiten al registrar la devolución de un alquiler.».
  - Pestañas «Todas», «Pendientes» y «Pagadas» (`PestanasDeFiltro`) para el
    filtro de pago (sección 6).
  - Una región `status` cuenta las facturas o explica que se emiten al devolver
    la última línea de un alquiler. Sin facturas, un estado vacío lleva a
    «Ver alquileres» (o a «Ver todas las facturas» con un filtro de pago).
  - La tabla compartida (`Tabla`) muestra el número (cabecera de la fila y
    enlace al detalle), la emisión, el cliente, el alquiler (enlace), el
    total, el **cobro** y el estado («Vigente», «Pagada» o «Anulada»). En el
    teléfono (menos de 40rem), tarjetas con el número (el mismo enlace), el
    cliente y la emisión, el estado con la frase del cobro y el total.
  - **Cobro** (`describirCobro` y `BarraDeCobro`): lo cobrado es el total
    menos el saldo. La columna dice «Saldo L 8,050.00» sin pagos, «Saldo
    L 4,000.00 · 65 % cobrado» con pagos parciales (el porcentaje se trunca:
    no llega a 100 % mientras quede saldo ni baja de 1 % con un pago) o «Pagada
    completa», y debajo va una barra: un `meter` nativo «Cobrado» de 0 al total,
    con lo cobrado como valor, en ámbar o, pagada, en verde.
  - Una factura **anulada** dice «No se cobra», sin barra: su fila se atenúa y
    su total va tachado (`<s>`), también en la tarjeta.
  - Paginación compartida (`Paginacion`) con la página en la URL
    (`?pagina=2`).
  - El admin ve el botón «Tasa de ISV».
- `/facturas/:id`: el detalle, con «Imprimir» en el encabezado.
  - **Documento** (`DocumentoDeLaFactura`, un `article` «Factura EQ-000123»):
    la marca de Equitrak con «Alquiler de maquinaria» y el número; la ficha con
    el cliente, su documento y su dirección, la fecha de emisión, el alquiler
    (enlace), quién la emitió y el estado; el aviso «Factura anulada» si lo
    está (sección 7); las líneas y, al pie, el subtotal, «ISV (15 %)» con la
    tasa con que se emitió, y el total; y la nota de comprobante interno.
  - Las líneas son la tabla «Detalle de la factura» (equipo, días, tarifa
    diaria, cargo por retraso e importe). En el teléfono son una lista con el
    cálculo de cada línea («10 días × L 1,500.00 + L 3,000.00 por retraso») y
    su importe, y los importes van debajo, para leerlos sin desplazarse.
  - Desde 64rem, el cobro y los pagos van en una columna a la derecha del
    documento (sección 6); en pantallas más estrechas, debajo.
  - **Versión imprimible:** «Imprimir» abre el diálogo de impresión del
    navegador (`window.print()`). Al imprimir (`@media print` de
    `documento.css`) solo sale el documento: se ocultan el encabezado de la
    página, la navegación, «Anular factura» y la columna del cobro.
  - Una factura que no existe muestra «Factura no encontrada» dentro del layout.
- `/facturas/tasa-isv` (solo el admin; un empleado ve «Acceso denegado»): la
  tasa vigente («Tasa vigente: 15 %, la tasa por defecto.» o «… fijada por Luis
  Mejía el 7 dic 2026.») y el formulario «Nueva tasa de ISV» (react-hook-form
  con `tasaIsvSchema`). El campo empieza con la tasa vigente. Al guardar, una
  región `status` lo confirma y la vista se vuelve a cargar.
- **Detalle del alquiler:** su ficha enlaza la factura («Factura EQ-000001»).
  La sección «Devoluciones» sigue a la vista en un alquiler devuelto, con «No
  quedan equipos en la obra.». El aviso de la última devolución termina en «Se
  emitió la factura EQ-000001.» y lleva el enlace «Ver» a ella.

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

| ID     | Acción o condición                                       | Resultado observable                                                                                          |
| ------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| FAC-01 | Abrir `/facturas` con una factura vigente y una anulada. | «2 facturas»; cada fila con su número (enlace), emisión, cliente, alquiler (enlace), total, cobro y estado.   |
| FAC-02 | Abrir `/facturas` sin facturas.                          | Explica que se emiten al devolver la última línea de un alquiler, sin tabla, y ofrece «Ver alquileres».       |
| FAC-03 | Pulsar «Siguiente».                                      | «Mostrando 1–20 de 21»; «Página 2 de 2» con `aria-current` y `?pagina=2` en la URL.                           |
| FAC-04 | Abrir `/facturas` como admin y como empleado.            | El admin ve «Tasa de ISV»; el empleado no.                                                                    |
| FAC-26 | Abrir `/facturas` en un teléfono (375 px).               | Tarjetas con el número, «Constructora Lempira · 7 dic 2026», el estado y el total; el número abre el detalle. |
| FAC-30 | Abrir el detalle de una factura.                         | Un documento «Factura EQ-000123» con la marca, el número, la ficha, las líneas y los importes, sin controles. |
| FAC-31 | Abrir una factura anulada.                               | El aviso «Factura anulada» va dentro del documento, así que se imprime con él.                                |
| FAC-35 | Abrir el detalle en un teléfono (375 px).                | Las líneas son una lista con su cálculo y su importe, y el subtotal, el ISV y el total van debajo.            |
| FAC-05 | Abrir el detalle de una factura.                         | Ficha del cliente y del alquiler; cada línea con días, tarifa, cargo e importe; subtotal, ISV (15 %), total.  |
| FAC-06 | Pulsar «Imprimir».                                       | Se abre el diálogo de impresión del navegador.                                                                |
| FAC-07 | Abrir una factura anulada.                               | Estado «Anulada» y el motivo.                                                                                 |
| FAC-08 | Abrir una factura que no existe.                         | «Factura no encontrada» con «Volver a facturas».                                                              |
| FAC-09 | Como admin, cambiar la tasa de 15 a 18.                  | Se envía `{ porcentaje: '18' }`, el aviso va en `status` y la tasa vigente pasa a 18 %.                       |
| FAC-10 | Escribir 120 y guardar.                                  | El error describe el campo, marcado como inválido, y no se llama a la API.                                    |
| FAC-11 | La API rechaza la tasa.                                  | El aviso va en un `alert` y el error de la API, junto al campo.                                               |
| FAC-12 | Un empleado abre `/facturas/tasa-isv`.                   | «Acceso denegado».                                                                                            |
| DEV-10 | Devolver la última línea de un alquiler.                 | El aviso termina en «Se emitió la factura EQ-000001.» y la ficha del alquiler enlaza la factura.              |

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

| ID     | Comprobación                                                                                                  | Resultado esperado                                                                                                                                                   |
| ------ | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FAC-13 | Revisar la lista, el detalle, su vista previa de impresión y la tasa de ISV en escritorio y a 320px de ancho. | Tablas con desplazamiento horizontal, importes alineados a la derecha, foco visible, y al imprimir solo el documento, sin cabecera, controles ni cobro, en una hoja. |

**Estado de FAC-13:** completado (JOS-64), en Chrome a 1440, 375 y 320 px y en
la emulación de impresión. En móvil, la tabla del detalle se desplazaba sin
que el teclado pudiera alcanzarla (WCAG 2.1.1); ahora es la región «Detalle
de la factura» y recibe el foco (FAC-24).

## 6. Pagos parciales (JOS-56)

**Card:** JOS-56. **Estado:** implementado con pruebas automatizadas; revisión
visual completada (FAC-23, JOS-64).

Un **pago** es un abono que el cliente hace a una factura en efectivo o por
transferencia, y una factura admite varios (`CONTEXT.md`). El personal los
registra a mano: no hay pasarela de pago (ADR 0012).

### Reglas

- **Saldo:** el total de la factura menos la suma de sus pagos
  (`saldoDeFactura` en `shared/src/pagos.ts`), con centavos enteros. Una
  factura con saldo 0 está **pagada** y aparece como «Pagada».
- **Monto:** en lempiras, mayor que 0 y con hasta 2 decimales; ignora los
  espacios y las comas de los miles (`1,000` → `1000.00`). No puede ser mayor
  que el saldo pendiente: un pago igual al saldo deja la factura pagada.
- **Método:** `efectivo` o `transferencia` (enum `metodo_pago`), sin valor por
  defecto: quien recibe el pago lo elige.
- **Fecha y autor:** la fecha es hoy en Tegucigalpa, y el pago queda a nombre
  de quien lo registra. Cualquier miembro del personal con sesión lo registra.
- **Factura anulada:** no admite pagos (409 `FACTURA_ANULADA`). Los que ya
  tenía se conservan.
- **Concurrencia:** el registro bloquea la fila de la factura
  (`SELECT … FOR UPDATE`) antes de calcular el saldo. Si llegan dos pagos a la
  vez, el segundo espera al primero y ve el saldo que dejó, así que juntos no
  superan el total.
- **Esquema:** la tabla `pagos` ya existía (migración `0004`), con
  `CHECK (monto > 0)` y RLS de solo `SELECT` e `INSERT`: un pago no se corrige
  ni se borra. Esta card no añade migraciones.

### API

| Método y ruta                  | Cuerpo              | Respuesta                               |
| ------------------------------ | ------------------- | --------------------------------------- |
| `POST /api/facturas/:id/pagos` | `{ monto, metodo }` | 201 factura con el pago, 400, 404 o 409 |
| `GET /api/facturas?pago=`      |                     | `pagada` o `pendiente`; otro valor, 400 |

- **Registro:** responde el detalle de la factura con el pago nuevo, su `saldo`
  y `pagada`. Un monto inválido o mayor que el saldo responde 400 `VALIDACION`
  con el error en `campos.monto` («El monto no puede ser mayor que el saldo
  pendiente: L 10,500.00.»), y un método desconocido, en `campos.metodo`. Una
  factura que no existe: 404; anulada: 409 `FACTURA_ANULADA`.
- **Detalle:** `pagos: [{ id, fecha, monto, metodo, registradoPor }]`, en el
  orden en que se registraron, con el nombre de quien registró cada uno.
- **Lista:** cada factura trae `saldo` y `pagada`, calculados con SQL al
  consultarla. `?pago=pagada` da las vigentes con saldo 0 y `?pago=pendiente`,
  las vigentes con saldo mayor que 0; las anuladas no aparecen con ningún
  filtro de pago. El filtro se combina con la paginación.

### Vistas

- **Lista:** la columna «Cobro» (sección 4) con el saldo y su barra, y el
  estado «Vigente» (con saldo pendiente, en ámbar), «Pagada» (en verde) o
  «Anulada». Las pestañas «Filtrar facturas» (una navegación con un enlace por
  pestaña y `aria-current="page"` en la actual) ofrecen «Todas», «Pendientes» y
  «Pagadas», y guardan el filtro en la URL (`?pago=pendiente`). Cambiar de
  pestaña vuelve a la primera página y conserva los demás parámetros. Sin
  resultados, la región `status` dice «Ninguna factura vigente está pagada.» o
  «Ninguna factura vigente tiene saldo pendiente.».
- **Detalle:** la columna del cobro, junto al documento (sección 4).
  - El panel «Cobro» muestra el total, lo pagado (el total menos el saldo), la
    barra «Cobrado» y el saldo pendiente destacado.
  - Mientras la factura es vigente y tiene saldo, el panel ofrece el formulario
    «Registrar un pago» (react-hook-form con `pagoSchema`): «Monto (L)» con el
    prefijo «L» y el saldo pendiente como ayuda; el botón «Usar el saldo
    completo», que escribe el saldo en el monto («13,000.00»); y «Método de
    pago», un grupo de radios con su `legend` cuyas opciones son botones grandes
    (dos por fila, o una si el formulario es estrecho). Al registrarlo, un
    aviso emergente dice «Pago registrado: L 1,000.00 en efectivo. Saldo
    pendiente: L 22,634.23.» (o «La factura quedó pagada.»), la factura se
    vuelve a cargar y el formulario queda vacío.
  - Una factura pagada muestra «La factura está pagada.» y una anulada, «Una
    factura anulada no admite pagos.», sin formulario.
  - La sección «Pagos» es una lista con un icono por método (`Banknote` para el
    efectivo y `ArrowLeftRight` para la transferencia, de lucide-react), el
    método, la fecha y quién lo registró, y el monto, en el orden en que se
    registraron; o «Aún no hay pagos.».
  - Al imprimir no salen ni el panel ni los pagos: solo el documento.

### Casos de prueba

Automatizados en
[FacturasPage.test.tsx](../frontend/src/features/facturacion/FacturasPage.test.tsx)
y [PagosDeLaFactura.test.tsx](../frontend/src/features/facturacion/PagosDeLaFactura.test.tsx);
los de la API, en
[pagos.test.ts](../backend/src/modules/facturacion/pagos.test.ts) y
[facturas.test.ts](../backend/src/modules/facturacion/facturas.test.ts), y los
de las reglas, en [pagos.test.ts](../shared/src/pagos.test.ts).

| ID     | Acción o condición                                                   | Resultado observable                                                                                                               |
| ------ | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| FAC-14 | Abrir `/facturas` con una factura pagada y otra con saldo.           | Columna «Cobro»; la de saldo 0, «Pagada completa» y «Pagada»; la otra, su saldo y «Vigente».                                       |
| FAC-15 | Elegir la pestaña «Pagadas» y pulsar «Siguiente».                    | `?pago=pagada` en la URL y en la API; la paginación conserva el filtro (`?pago=pagada&pagina=2`).                                  |
| FAC-16 | Abrir `?pago=pendiente` sin resultados y elegir «Todas».             | «Ninguna factura vigente tiene saldo pendiente.» sin tabla; «Todas» quita el filtro de la URL.                                     |
| FAC-27 | En la página 2, elegir la pestaña «Pendientes».                      | `?pago=pendiente` sin `pagina`, y «Pendientes» con `aria-current`.                                                                 |
| FAC-28 | Abrir `/facturas` con facturas parcial, pagada, sin pagos y anulada. | La barra «Cobrado» de cada vigente vale total − saldo sobre el total; la anulada, «No se cobra», sin barra y con el total tachado. |
| FAC-29 | Abrir `/facturas` en un teléfono.                                    | Cada tarjeta dice su cobro («Saldo L 13,634.23 · 42 % cobrado», «Pagada completa», «No se cobra»).                                 |
| FAC-17 | Abrir una factura con dos pagos.                                     | Total, pagado y saldo pendiente en «Cobro»; cada pago de la lista con su método, fecha, quién lo registró y monto.                 |
| FAC-18 | Registrar L 1,000 en efectivo.                                       | Se envía `{ monto: '1000.00', metodo: 'efectivo' }`, un aviso emergente lo confirma y el saldo baja.                               |
| FAC-19 | Pulsar «Registrar pago» vacío y luego con un monto de 0.             | Errores junto al monto y al método, marcados como inválidos, sin llamar a la API.                                                  |
| FAC-20 | La API rechaza un pago mayor que el saldo.                           | El aviso va en un `alert` y el error de la API, junto al monto.                                                                    |
| FAC-21 | Abrir una factura con saldo 0.                                       | Estado «Pagada», «La factura está pagada.» y sin formulario.                                                                       |
| FAC-22 | Abrir una factura anulada.                                           | «Una factura anulada no admite pagos.» y sin formulario.                                                                           |
| FAC-24 | Recorrer el detalle con Tab en una pantalla estrecha.                | La región «Detalle de la factura» recibe el foco y su tabla se desplaza con las flechas.                                           |
| FAC-25 | Abrir una factura con dos pagos.                                     | Cada pago es un elemento de la lista «Pagos», que se ajusta al ancho sin región desplazable.                                       |
| FAC-32 | Abrir una factura con dos pagos.                                     | La barra «Cobrado» del panel vale L 10,634.23 (total − saldo) sobre L 23,634.23.                                                   |
| FAC-33 | Escribir un monto y pulsar «Usar el saldo completo».                 | El monto pasa a «13,000.00»; al registrarlo se envía `13000.00` y la factura queda pagada.                                         |
| FAC-34 | Abrir el formulario de pago.                                         | «Método de pago» es un `fieldset` con su `legend` y un radio por método.                                                           |

La API y las reglas se prueban contra PostgreSQL real, con el rol de la API:

- **Registro:** 201 con el pago de hoy a nombre de quien lo registra y el saldo
  reducido en su monto; varios pagos parciales hasta saldo 0 y `pagada`; 400
  junto a `monto` con un pago mayor que el saldo (también en una factura ya
  pagada), con un monto de 0, negativo o vacío; 400 junto a `metodo`; 409 en
  una factura anulada (marcada directamente en la base); 404 con un id
  inexistente o inválido; 401 sin sesión. Ningún rechazo guarda el pago.
- **Concurrencia:** con la factura bloqueada por otra transacción que registra
  L 7,000.00, un pago de L 7,000.00 espera a que termine y responde 400 con el
  saldo de L 4,500.00; dos pagos simultáneos de L 7,000.00 sobre L 11,500.00:
  uno 201 y el otro 400, y queda un solo pago.
- **Lista y detalle:** el saldo de cada factura y `pagada` con saldo 0; los
  filtros `pagada` y `pendiente` dejan fuera las anuladas y cuentan bien el
  total; 400 con otro filtro; el detalle muestra los pagos con quién los
  registró.
- **Reglas de `shared`:** el saldo sin pagos, con uno, con varios y en 0, sin
  perder centavos; un monto igual al saldo no lo excede y uno un centavo mayor
  sí; el monto se normaliza (`1,250.5` → `1250.50`) y se rechazan el vacío, 0,
  negativos, 3 decimales y letras; el método se exige.

### Revisión visual

| ID     | Comprobación                                                                                       | Resultado esperado                                                                                                             |
| ------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| FAC-23 | Revisar las pestañas de la lista y la columna del cobro con su formulario en escritorio y a 320px. | Pestañas y formulario sin desbordes, objetivos de 44px, foco visible, errores junto a sus campos y, al imprimir, sin el cobro. |

**Estado de FAC-23:** completado (JOS-64). Al imprimir salía el formulario de
pago en una segunda hoja: `facturacion.css` se carga después de `pagos.css` y
su regla de pantalla le ganaba a la de impresión. La regla de `@media print`
ahora sube su especificidad. La tabla de pagos era la región «Tabla de pagos»
y recibía el foco en móvil (FAC-25).

**JOS-79:** revisado con Playwright y la API simulada a 1440 y 375 px y en la
emulación de impresión. Ninguna vista desborda la página; al imprimir sale solo
el documento. Las reglas de impresión de `documento.css` llevan tres clases
porque `pagos.css` puede cargarse después y su regla de pantalla mostraba la
columna del cobro en la hoja. La lista de pagos sustituye a la tabla y ya no
necesita desplazarse (FAC-25).

## 7. Anulación (JOS-57)

Solo el **admin** anula una factura, con un motivo. Nada con historial se borra
(ADR 0012): la factura anulada conserva su número, sus importes, sus líneas y
sus pagos, pero deja de contar en los ingresos. Es el caso de uso «Anular
factura» de [uml.md](arquitectura/uml.md).

### Reglas

- **Qué guarda:** `anulada_en` (ahora), `anulada_por` (el admin) y
  `motivo_anulacion`, con un `UPDATE` de la fila; el `CHECK
facturas_anulacion_completa` exige los tres o ninguno. No hay migración: las
  columnas y la política `facturas_update` ya existían.
- **Motivo:** obligatorio, sin los espacios externos y de hasta 500 caracteres
  (`anulacionSchema` en `shared/src/anulacion.ts`).
- **Una sola vez:** volver a anularla responde 409 `FACTURA_ANULADA` y no cambia
  la anulación anterior.
- **Concurrencia:** el `UPDATE` lleva `WHERE anulada_en IS NULL`. PostgreSQL
  bloquea la fila y vuelve a evaluar la condición tras la otra transacción, así
  que de dos anulaciones simultáneas una anula y la otra responde 409.
- **Número:** no se reutiliza. La anulación no toca `numeracion_facturas`, así
  que la siguiente emisión toma el número siguiente.
- **Pagos:** los ya registrados se conservan y se muestran como registro
  (`pagos` solo admite `SELECT` e `INSERT`). Un pago nuevo en una
  factura anulada responde 409 `FACTURA_ANULADA` (sección 6). El pago bloquea
  la factura con `FOR UPDATE` antes de comprobarlo: como la anulación bloquea la misma fila, un pago y una
  anulación simultáneos se ordenan.
- **Ingresos:** las facturas anuladas no cuentan. Hoy no hay ningún cálculo de
  ingresos; el reporte de ingresos (JOS-62) debe filtrar `anulada_en IS NULL`.

### API

| Método y ruta                              | Cuerpo       | Respuesta                                                            |
| ------------------------------------------ | ------------ | -------------------------------------------------------------------- |
| `POST /api/facturas/:id/anulacion` (admin) | `{ motivo }` | 200 detalle, 400, 403 `ACCESO_DENEGADO`, 404 o 409 `FACTURA_ANULADA` |

- Responde el detalle de la factura, como `GET /api/facturas/:id`.
- El detalle incluye `anulacion: { fecha, motivo, anuladaPor }`, con la fecha
  ISO y el nombre del admin, o null si la factura está vigente. `anulada` y
  `motivoAnulacion` siguen igual.
- Un id inexistente o que no es un entero positivo responde 404 `NO_ENCONTRADO`.

### Vistas

- **Detalle, solo para el admin:** «Anular factura» abre la confirmación
  «Confirmar la anulación», que explica que la factura conserva su número y sus
  datos pero deja de contar en los ingresos, y pide el «Motivo de la anulación»
  (react-hook-form con `anulacionSchema`). El foco pasa al motivo; «Cancelar»
  la cierra y lo devuelve a «Anular factura». Al anularla, una región `status`
  dice «Factura EQ-000123 anulada.» y el detalle se vuelve a cargar. Un empleado
  no ve el botón. Al imprimir, el control no aparece.
- **Factura anulada, para todo el personal:** la ficha dice «Anulada» y, debajo,
  el aviso «Factura anulada» muestra el motivo, el día y el admin que la anuló.
  Se imprime con el comprobante. La lista ya marcaba la factura como «Anulada».

### Casos de prueba

Automatizados en
[AnularFactura.test.tsx](../frontend/src/features/facturacion/AnularFactura.test.tsx);
los de la API, en
[anulacion.test.ts](../backend/src/modules/facturacion/anulacion.test.ts) y
[facturas.test.ts](../backend/src/modules/facturacion/facturas.test.ts), y los del
motivo, en [anulacion.test.ts](../shared/src/anulacion.test.ts).

| ID     | Acción o condición                          | Resultado observable                                                                                     |
| ------ | ------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| ANU-01 | Un empleado abre el detalle de una factura. | No ve «Anular factura».                                                                                  |
| ANU-02 | Como admin, pulsar «Anular factura».        | La confirmación explica la anulación y el foco pasa al motivo; no se llama a la API.                     |
| ANU-03 | Pulsar «Confirmar anulación» sin motivo.    | El error describe el motivo, marcado como inválido y con el foco; no se llama a la API.                  |
| ANU-04 | Pulsar «Cancelar».                          | Se cierra la confirmación, el foco vuelve a «Anular factura» y no se llama a la API.                     |
| ANU-05 | Anularla con un motivo.                     | Se envía `{ motivo }` sin espacios externos, un aviso emergente lo confirma y la ficha pasa a «Anulada». |
| ANU-06 | La API rechaza la anulación.                | El aviso va en un `alert` y el motivo se conserva.                                                       |
| ANU-07 | Abrir una factura anulada como admin.       | Aviso «Factura anulada» con el motivo, el día y el admin; sin «Anular factura».                          |

La API se prueba contra PostgreSQL real, con el rol de la API: el admin la anula
y la respuesta trae la anulación; la fila conserva el número y los importes y
guarda la fecha, el admin y el motivo; 403 para un empleado; 400 junto a
`motivo` sin motivo, con solo espacios o con más de 500 caracteres; 409 si ya
está anulada, sin cambiar la anulación anterior; 404 con un id inexistente o
inválido; 401 sin sesión; dos anulaciones simultáneas dan 200 y 409; la
siguiente emisión toma el número siguiente; y la lista la sigue mostrando,
marcada como anulada.

### Revisión visual

| ID     | Comprobación                                                                                                        | Resultado esperado                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| ANU-08 | Revisar la confirmación y el aviso de una factura anulada en escritorio, a 320px y en la vista previa de impresión. | Botón rojo con foco visible, el aviso destacado y legible, y al imprimir el aviso en blanco y negro sin los controles. |

**Estado de ANU-08:** completado (JOS-64), en Chrome a 1440, 375 y 320 px y en
la emulación de impresión: el aviso sale con borde negro y sin botones.
