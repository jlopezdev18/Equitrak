# Reportes

**Cards:** JOS-61 (utilización) y JOS-62 (ingresos, alquileres vencidos y
equipos en mantenimiento). **Estado:** implementados con pruebas automatizadas;
revisión visual completada (REP-10 y REP-22, JOS-64); pendiente la de las
transiciones entre pestañas (REP-24).

Solo el admin consulta los reportes. Cada uno tiene su pestaña en `/reportes`.
Las secciones 1 a 5 describen la utilización y la [sección 6](#6-ingresos-alquileres-vencidos-y-equipos-en-mantenimiento),
los otros tres reportes.

## 1. Objetivo

La **utilización** es el porcentaje de días en que un equipo o una categoría
estuvo alquilado dentro de un rango de fechas (`CONTEXT.md`). El admin la
consulta para ver qué equipos y categorías se alquilan más y cuáles casi no
salen. Solo el admin consulta los reportes.

El reporte se calcula con SQL al consultarlo, sin tablas de resumen (ADR 0012).

## 2. Reglas

- **Rango:** `desde` y `hasta` son días completos en Tegucigalpa, escritos como
  `AAAA-MM-DD`, **ambos incluidos**: del 1 al 30 son 30 días. `hasta` no puede
  ser anterior a `desde` ni posterior a hoy en Tegucigalpa
  (`hoyEnTegucigalpa`). La utilización mide lo que ya pasó, así que un día
  futuro no cuenta como posible. Lo valida `consultaUtilizacionSchema` de
  `shared/src/reportes.ts`, que usan el formulario y la API.
- **Día alquilado:** un día cuenta si el equipo tenía una línea de alquiler
  entregada ese día: de su **entrega** a su **devolución**, las dos incluidas,
  o **hasta hoy** si el equipo sigue fuera, aunque su fecha de fin ya haya
  pasado (alquiler vencido).
  - Solo cuentan las líneas entregadas o devueltas. Las **reservadas** y las
    **canceladas** no tienen entrega y no cuentan.
  - Una línea que empieza antes del rango o termina después solo cuenta sus
    días **dentro del rango**.
  - El día en que el equipo vuelve en una línea y sale en otra cuenta **una
    vez**.
- **Días posibles:** los días del rango desde el **alta** del equipo (el día
  de su alta en Tegucigalpa), o desde `desde` si es anterior, hasta `hasta`.
  Un equipo dado de alta después de `hasta` no aparece.
- **Fuera de servicio:** los equipos que **hoy están fuera de servicio** no
  aparecen ni cuentan en su categoría, aunque tuvieran alquileres en el rango.
  Dejaron de poder alquilarse, y sus días sin poder alquilarse bajarían la
  utilización de su categoría. Un equipo reactivado vuelve a aparecer con todos
  sus días desde el alta. Los equipos **en mantenimiento** sí cuentan: siguen
  en la flota, y el tiempo en el taller es tiempo sin alquilar.
  - Descartado: restar a cada equipo los días que pasó fuera de servicio.
    Exigiría reconstruir esos periodos desde el historial de estado, y el
    reporte perdería sencillez para un caso poco frecuente.
- **Utilización de un equipo:** días alquilados entre días posibles, en
  porcentaje con un decimal (`porcentajeDeUtilizacion`): 15 de 30 días son
  50 %, 1 de 3 son 33.3 %.
- **Utilización de una categoría:** la **suma** de los días alquilados de sus
  equipos entre la **suma** de sus días posibles, no el promedio de sus
  porcentajes. Un equipo con 15 de 30 días y otro con 10 de 10 dan 25 de 40,
  62.5 % (el promedio daría 75 %). Una categoría sin equipos que cuenten no
  aparece.
- **Orden:** de la mayor utilización a la menor; a la par, por código interno
  (equipos) o por nombre (categorías).

## 3. API

`GET /api/reportes/utilizacion?desde=&hasta=&agrupar=` exige sesión
(`requiereSesion`; 401 sin ella) y el rol admin (`requiereRol('admin')`; 403
`ACCESO_DENEGADO` para un empleado). Los errores siguen el formato común
(ADR 0011).

- `agrupar` es `equipo` (por defecto) o `categoria`.
- Responde `{ desde, hasta, agrupar, datos }`:
  - Por equipo, cada fila es `{ id, codigoInterno, nombre, categoria,
diasAlquilados, diasPosibles, utilizacion }`.
  - Por categoría, `{ id, nombre, equipos, diasAlquilados, diasPosibles,
utilizacion }`, donde `equipos` es cuántos cuentan en el rango.
  - `utilizacion` es el porcentaje con un decimal (`50`, `33.3`).
- 400 `VALIDACION` con el error en `campos.desde`, `campos.hasta` o
  `campos.agrupar` si falta una fecha, no es un día real, el rango está
  invertido, `hasta` es posterior a hoy o la agrupación no existe.

### Dependencias entre módulos

`reportes` no tiene tablas ni lee las ajenas
([c4.md](arquitectura/c4.md), ADR 0001): combina lo que exportan otros
módulos en su `index.ts`.

- **alquileres:** `diasAlquiladosPorEquipo(db, { desde, hasta }, hoy?)`, nueva
  en `alquileres/utilizacion.ts`. Devuelve un `Map` de id de equipo a días
  alquilados en el rango, solo de los equipos con alguno. La consulta recorta
  cada línea entregada o devuelta al rango (`greatest` y `least`), la expande
  en días con `generate_series` y cuenta los días distintos por equipo.
- **catálogo:** `obtenerEquiposConAlta(db)`, nueva, con el código, el nombre,
  la categoría y el día del alta de cada equipo.
- **seguimiento:** `equiposConEstado(db, 'fuera_de_servicio')` para dejar fuera
  los equipos dados de baja.
- **auth:** `requiereSesion` y `requiereRol` en las rutas.

**Esquema:** no hay tablas ni migraciones nuevas. El rol `equitrak_api` ya
puede leer `lineas_alquiler`, `equipos`, `categorias` y `estados_equipo`.

## 4. Vistas

Viven en `frontend/src/features/reportes/` y sustituyen la página provisional
de Reportes, dentro de `RequireAdmin`: un empleado que abre la URL ve «Acceso
denegado». Los datos llegan con un loader (ADR 0007).

- `/reportes` lleva a `/reportes/utilizacion`. Encima de cada reporte, una
  navegación «Tipos de reporte» con una pestaña por reporte (Utilización,
  Ingresos, Alquileres vencidos y Equipos en mantenimiento). Son enlaces,
  porque cada reporte tiene su URL, y la actual lleva `aria-current="page"`.
- `/reportes/utilizacion`: «Reporte de utilización».
  - **Formulario** con react-hook-form y `consultaUtilizacionSchema`: Desde,
    Hasta y «Agrupar por» (Equipo o Categoría), y el botón «Consultar». La
    consulta vive en la URL (`?desde=&hasta=&agrupar=`); sin ella, o si no es
    válida, muestra los **últimos 30 días, hoy incluido, por equipo**. Los
    errores aparecen junto a su campo, asociados con `aria-describedby`, con el
    foco en el primero, y no se consulta la API.
  - Una región `status` cuenta los equipos o las categorías y repite el rango,
    o avisa si no hay ninguno.
  - **Gráfico de barras** horizontales, de la mayor utilización a la menor: el
    nombre, la barra sobre una escala de 0 a 100 % con guías en 25, 50 y 75, y
    el porcentaje en su extremo. Es una sola serie, así que no lleva leyenda.
    Al pasar el puntero, cada fila muestra sus días. Las barras son SVG sin
    librería de gráficos: con una sola serie basta y no se añade una
    dependencia.
  - **Tabla ordenable** con los mismos datos, para quien no ve el gráfico: por
    equipo, Código, Equipo, Categoría, Días alquilados, Días posibles y
    Utilización; por categoría, Categoría, Equipos y las mismas cifras. Cada
    encabezado es un botón que ordena por esa columna (el texto de la A a la Z
    y las cifras de mayor a menor, y al revés en la segunda pulsación), con
    `aria-sort` en la columna ordenada. Empieza por la utilización, de mayor a
    menor.
  - Si la API falla, «No se pudo cargar el reporte» bajo las pestañas, con
    «Volver a intentarlo», que repite la misma URL.

## 5. Casos de prueba

Automatizados en
[UtilizacionPage.test.tsx](../frontend/src/features/reportes/UtilizacionPage.test.tsx),
[AppLayout.test.tsx](../frontend/src/features/layout/AppLayout.test.tsx) y, los
de la API, en
[utilizacion.test.ts](../backend/src/modules/reportes/utilizacion.test.ts),
[alquileres/utilizacion.test.ts](../backend/src/modules/alquileres/utilizacion.test.ts),
[catalogo/index.test.ts](../backend/src/modules/catalogo/index.test.ts) y
[reportes.test.ts](../shared/src/reportes.test.ts).

| ID     | Acción o condición                                          | Resultado observable                                                                                               |
| ------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| REP-01 | Un admin pulsa «Reportes» en la navegación.                 | `/reportes/utilizacion` con los últimos 30 días por equipo; la tabla muestra cada equipo y su porcentaje (`50 %`). |
| REP-02 | Abrir el reporte por equipo.                                | El gráfico lista cada equipo con su porcentaje, de la mayor utilización a la menor.                                |
| REP-03 | Consultar del 1 al 30 de noviembre agrupado por categoría.  | La URL lleva la consulta; la tabla y el gráfico pasan a categorías, con sus equipos y `62.5 %`.                    |
| REP-04 | Abrir la URL con un rango y `agrupar=categoria`.            | El formulario llega con esos valores.                                                                              |
| REP-05 | Consultar con Hasta anterior a Desde.                       | «La fecha de fin no puede ser anterior a la de inicio.» junto a Hasta, con el foco, y no se llama a la API.        |
| REP-06 | Consultar con Hasta posterior a hoy.                        | «La fecha de fin no puede ser posterior a hoy.» junto a Hasta.                                                     |
| REP-07 | Pulsar los encabezados Utilización, Equipo y Días posibles. | Las filas se reordenan y `aria-sort` marca la columna y la dirección.                                              |
| REP-08 | Abrir un rango sin equipos que cuenten.                     | «No hay equipos que se pudieran alquilar en este rango.», sin tabla ni gráfico.                                    |
| REP-09 | La API falla.                                               | «No se pudo cargar el reporte» dentro del layout, con «Volver a intentarlo».                                       |
| APP-06 | Un empleado abre `/reportes/utilizacion`.                   | Aviso «Acceso denegado» sin mostrar los enlaces de admin.                                                          |

La API se prueba contra PostgreSQL real, con el rol de la API:

- **Criterios de la card:** un equipo alquilado 15 de 30 días muestra 50 %; los
  días de líneas reservadas o canceladas no cuentan; un alquiler que empieza
  antes del rango solo cuenta sus días dentro del rango; la utilización por
  categoría es la suma de días alquilados entre la suma de días posibles (25 de
  40, 62.5 %, no el 75 % del promedio); un empleado recibe 403.
- Un equipo que sigue fuera cuenta hasta hoy; uno dado de alta en el rango
  cuenta sus días posibles desde el alta, y uno dado de alta después del rango
  no aparece.
- Los equipos fuera de servicio no aparecen ni cuentan en su categoría; los que
  están en mantenimiento sí.
- Orden por utilización y, a la par, por código interno; `agrupar` es `equipo`
  si no se indica.
- 401 sin sesión, y 400 sin fechas, con un día que no existe, con el rango
  invertido, con `hasta` después de hoy y con una agrupación que no existe.
- `diasAlquiladosPorEquipo`: días de la entrega a la devolución, ambos
  incluidos; recorte al rango por los dos extremos; un día compartido entre dos
  líneas cuenta una vez; sin `hoy`, usa hoy en Tegucigalpa.
- `obtenerEquiposConAlta`: el día del alta en Tegucigalpa, aunque en UTC ya sea
  el día siguiente.

### Revisión visual

| ID     | Comprobación                                                          | Resultado esperado                                                                                                                                                                            |
| ------ | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REP-10 | Revisar el formulario, el gráfico y la tabla en escritorio y a 320px. | Formulario en una fila en escritorio y apilado en móvil; barras de 16px con el extremo redondeado y el nombre encima de la barra en móvil; tabla con desplazamiento horizontal; foco visible. |

**Estado de REP-10:** completado (JOS-64), en Chrome a 1440, 375 y 320 px, con
los datos de demo. Sin desbordamiento ni avisos de axe.

## 6. Ingresos, alquileres vencidos y equipos en mantenimiento

**Card:** JOS-62. Igual que la utilización, se calculan con SQL al
consultarlos, sin tablas de resumen (ADR 0012). Cada módulo calcula sus
agregados y `reportes` los combina, sin leer tablas ajenas
([c4.md](arquitectura/c4.md), ADR 0001).

### Reglas

- **Rango de meses:** los ingresos y el coste de mantenimiento se consultan por
  meses completos, `desde` y `hasta` escritos como `AAAA-MM` y **ambos
  incluidos**. `hasta` no puede ser anterior a `desde` ni posterior al mes
  actual en Tegucigalpa. Lo valida `consultaPorMesesSchema` de
  `shared/src/reportes.ts`, que usan el formulario y la API. Cada mes del rango
  aparece en la respuesta, con ceros si no hubo movimientos, para que el
  gráfico y la tabla no salten meses.
- **Ingresos de un mes:** las facturas **no anuladas** con fecha de emisión en
  ese mes. Por cada mes: cuántas son, lo **facturado** (la suma de sus totales,
  ISV incluido), el **ISV**, lo **cobrado** (los pagos de esas facturas, en
  cualquier fecha) y el **saldo pendiente** (facturado menos cobrado). Así la
  suma de un mes coincide con la de sus facturas, y anular una factura la quita
  del mes con sus pagos.
  - Descartado: contar lo cobrado por la fecha del pago. Un mes mostraría pagos
    de facturas de otros meses, y el saldo dejaría de ser el de sus facturas.
- **Alquiler vencido:** una línea entregada cuya fecha de fin es anterior a hoy
  en Tegucigalpa y que aún no se devuelve, con los **días de atraso** desde la
  fecha de fin (si terminó ayer, 1). Es la misma definición que el filtro
  «Vencidos» de la lista de alquileres y que el dashboard: el reporte lista
  líneas y la lista, sus alquileres, pero son los mismos alquileres. No tiene
  rango: muestra lo vencido hoy.
- **Equipo en mantenimiento:** un equipo con una orden de mantenimiento
  **abierta**, con los **días en mantenimiento** desde la apertura hasta hoy
  (abierta ayer, 1; hoy, 0). Al cerrar la orden, el equipo sale del reporte.
- **Coste de mantenimiento de un mes:** la suma del coste de las órdenes
  **cerradas** ese mes, por su fecha de cierre, porque es cuando se fija el
  coste final. Una orden abierta con un coste anotado no cuenta todavía.
- **Importes:** en lempiras con 2 decimales, como texto (`"13800.00"`), para no
  perder precisión. Las sumas se hacen en centavos enteros.

### API

Las tres rutas exigen sesión (401 sin ella) y el rol admin (403
`ACCESO_DENEGADO` para un empleado), como la de utilización.

- `GET /api/reportes/ingresos?desde=&hasta=` responde `{ desde, hasta, meses,
totales }`. Cada mes es `{ mes, facturas, facturado, isv, cobrado, saldo }`, y
  `totales` tiene los mismos campos sin `mes`.
- `GET /api/reportes/vencidos` responde `{ hoy, datos }`, de la línea más
  atrasada a la menos. Cada línea es `{ id, alquilerId, cliente, telefono,
codigoInterno, equipo, obra, fechaFin, diasDeAtraso }`, con el teléfono en
  E.164.
- `GET /api/reportes/mantenimiento?desde=&hasta=` responde `{ desde, hasta,
hoy, enMantenimiento, costePorMes, costeTotal }`. `enMantenimiento` va de la
  orden abierta hace más tiempo a la más reciente, cada una `{ ordenId,
equipoId, codigoInterno, equipo, tipo, fechaApertura, diasEnMantenimiento }`;
  cada mes del coste es `{ mes, ordenes, coste }`.
- 400 `VALIDACION` con el error en `campos.desde` o `campos.hasta` si falta un
  mes, no es un mes real, el rango está invertido o `hasta` es posterior al mes
  actual.

### Dependencias entre módulos

- **facturación:** `ingresosPorMes(db, { desde, hasta })`, nueva en
  `facturacion/ingresos.ts`. Suma por mes las facturas no anuladas y los pagos
  de cada una.
- **alquileres:** `lineasVencidas(db, hoy)`, la que ya usan el dashboard y el
  aviso de vencimiento.
- **mantenimiento:** `equiposEnMantenimiento(db, hoy?)` y `costePorMes(db, {
desde, hasta })`, nuevas en `mantenimiento/reportes.ts`.
- **clientes:** `obtenerClientes` para el nombre y el teléfono del cliente.
- **catálogo:** `obtenerEquipos` para el código y el nombre del equipo.

**Esquema:** no hay tablas ni migraciones nuevas. El rol `equitrak_api` ya
puede leer `facturas`, `pagos` y `ordenes_mantenimiento`.

### Vistas

Viven en `frontend/src/features/reportes/`, dentro de `RequireAdmin`, con un
loader cada una (ADR 0007). Reutilizan la tabla ordenable (`TablaOrdenable`) y
el gráfico de barras, que ahora es genérico (`GraficoDeBarras`: recibe el valor
de cada barra, la cifra que se lee y el máximo de la escala).

Al cambiar de pestaña, `ReportesLayout` anima el cambio con el componente
`<ViewTransition>` de React: el subrayado se desliza a la pestaña nueva y el
reporte se funde con el siguiente. Los filtros no animan nada, y con
`prefers-reduced-motion: reduce` no hay animación.

- `/reportes/ingresos`: «Reporte de ingresos».
  - **Formulario** con react-hook-form y `consultaPorMesesSchema`: Desde y
    Hasta como campos de mes, y «Consultar». La consulta vive en la URL
    (`?desde=&hasta=`); sin ella, o si no es válida, muestra los **últimos 6
    meses, el actual incluido**. Los errores aparecen junto a su campo, con el
    foco en el primero.
  - Una región `status` cuenta las facturas vigentes y repite el rango, o avisa
    si no hay ninguna (y entonces no hay totales, gráfico ni tabla).
  - **Totales del rango:** Facturado, ISV, Cobrado y Saldo pendiente.
  - **Gráfico** «Facturado por mes», con la escala hasta el mes más alto; al
    pasar el puntero, lo cobrado.
  - **Tabla** «Ingresos por mes»: Mes, Facturas, Facturado, ISV, Cobrado y
    Saldo pendiente, ordenada por mes.
- `/reportes/vencidos`: «Alquileres vencidos». Región `status` con el número de
  líneas vencidas y el día, y la **tabla** «Líneas vencidas»: Cliente (enlace al
  alquiler), Teléfono, Equipo, Obra, Fecha de fin y Días de atraso, de la más
  atrasada a la menos.
- `/reportes/mantenimiento`: «Reporte de mantenimiento», con dos secciones.
  - **Equipos en mantenimiento:** cuántos hay y la tabla con Código, Equipo,
    Orden (enlace a la orden), Tipo, Abierta el y Días en mantenimiento.
  - **Coste de mantenimiento por mes:** el formulario de meses (solo afecta al
    coste), una región `status` con las órdenes cerradas, el rango y el coste
    total, y el gráfico y la tabla «Coste por mes».

### Casos de prueba

Automatizados en
[ReportesOperacion.test.tsx](../frontend/src/features/reportes/ReportesOperacion.test.tsx)
y, los de la API, en
[operacion.test.ts](../backend/src/modules/reportes/operacion.test.ts),
[facturacion/ingresos.test.ts](../backend/src/modules/facturacion/ingresos.test.ts),
[mantenimiento/reportes.test.ts](../backend/src/modules/mantenimiento/reportes.test.ts)
y [reportes.test.ts](../shared/src/reportes.test.ts).

| ID     | Acción o condición                               | Resultado observable                                                                                                 |
| ------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| REP-11 | Abrir un reporte y pulsar la pestaña «Ingresos». | Cuatro pestañas; la actual con `aria-current="page"`, y se abre el reporte de ingresos.                              |
| REP-12 | Abrir `/reportes/ingresos` sin consulta.         | Desde y Hasta con los últimos 6 meses, el actual incluido.                                                           |
| REP-13 | Abrir los ingresos de octubre a noviembre.       | «2 facturas vigentes, de octubre de 2026 a noviembre de 2026.», los cuatro totales, el gráfico y la tabla por mes.   |
| REP-14 | Consultar otro rango de meses.                   | La URL lleva `?desde=&hasta=` y se pide ese rango a la API.                                                          |
| REP-15 | Consultar con Hasta anterior a Desde.            | «El mes de fin no puede ser anterior al de inicio.» junto a Hasta, con el foco.                                      |
| REP-16 | Un rango sin facturas vigentes.                  | «No hay facturas vigentes emitidas en este rango.», sin tabla ni gráfico.                                            |
| REP-17 | Abrir «Alquileres vencidos».                     | «2 líneas vencidas al 8 dic 2026.» y la tabla con el cliente (enlace al alquiler), su teléfono y los días de atraso. |
| REP-18 | Sin líneas vencidas.                             | «No hay alquileres vencidos.», sin tabla.                                                                            |
| REP-19 | Abrir «Equipos en mantenimiento».                | La tabla de equipos con su orden (enlace) y días, el resumen del coste, el gráfico y la tabla «Coste por mes».       |
| REP-20 | Sin equipos en el taller ni órdenes cerradas.    | «No hay equipos en mantenimiento.» y «No se cerraron órdenes en este rango.», sin tablas ni gráfico.                 |
| REP-21 | La API falla.                                    | «No se pudo cargar el reporte» bajo las pestañas, con «Volver a intentarlo» a la misma URL.                          |
| REP-23 | Pulsar otra pestaña.                             | El cambio se hace con una transición de vista (`document.startViewTransition`).                                      |

La API se prueba contra PostgreSQL real, con el rol de la API:

- **Criterios de la card:** la suma de ingresos de un mes coincide con la suma
  de sus facturas no anuladas; anular una factura (con
  `POST /api/facturas/:id/anulacion`) la quita de los ingresos; los alquileres
  del reporte de vencidos son los mismos que los del filtro «Vencidos» de
  `GET /api/alquileres`; cerrar una orden (con
  `POST /api/ordenes-mantenimiento/:id/cierre`) quita el equipo del reporte y
  suma su coste en el mes actual; un empleado recibe 403 en los tres reportes.
- 401 sin sesión, y 400 sin meses, con el rango invertido y con `hasta`
  posterior al mes actual.
- `ingresosPorMes`: lo cobrado de un mes incluye los pagos posteriores de sus
  facturas; una factura anulada no cuenta, ni sus pagos; cada mes del rango
  aparece, con ceros si no hubo facturas; agrupa por año y mes.
- `equiposEnMantenimiento`: de la orden más antigua a la más reciente, sin las
  cerradas; abierta hoy, 0 días. `costePorMes`: solo las órdenes cerradas, por
  su fecha de cierre, con ceros en los meses sin cierres.
- `consultaPorMesesSchema`, `mesesDelRango`, `mesSiguiente` y `diasDesde` en
  `shared`.

### Revisión visual

| ID     | Comprobación                                                                      | Resultado esperado                                                                                                                                                 |
| ------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| REP-22 | Revisar las pestañas, los totales y las tres vistas nuevas en escritorio y 320px. | Pestañas en una fila con desplazamiento horizontal; totales en 4 columnas en escritorio y 2 en móvil; tablas con desplazamiento; foco visible.                     |
| REP-24 | Cambiar de pestaña, con y sin `prefers-reduced-motion: reduce`.                   | El subrayado se desliza a la pestaña nueva y el reporte se funde con el siguiente; con movimiento reducido, cambia sin animación. Consultar filtros no anima nada. |

**Estado de REP-22:** completado (JOS-64), como REP-10, en las cuatro pestañas y
como empleado, que ve «Acceso denegado».

**Estado de REP-24:** pendiente. jsdom no aplica el CSS ni anima las transiciones.
