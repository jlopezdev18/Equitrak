# Reportes: utilización por equipo y por categoría

**Card:** JOS-61. **Estado:** implementado con pruebas automatizadas; revisión
visual pendiente (REP-10).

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

- `/reportes` lleva a `/reportes/utilizacion`, el único reporte por ahora.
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
  - Si la API falla, «No se pudo cargar el reporte» dentro del layout, con
    «Volver a intentarlo».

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

**Estado de REP-10:** pendiente. jsdom no aplica el CSS, así que las pruebas
automatizadas no lo cubren.
