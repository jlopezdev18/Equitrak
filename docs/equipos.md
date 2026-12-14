# Catálogo: equipos

**Cards:** JOS-44 (equipos), JOS-45 (estado físico, ubicación declarada e
historial) y JOS-46 (baja y reactivación). **Estado:** implementado con pruebas
automatizadas; revisión visual completada (VIS-07, VIS-08 y VIS-09, JOS-64).

## 1. Objetivo

Un **equipo** es una unidad física e individual de maquinaria, identificada por
su código interno y su número de serie, con su propia tarifa diaria
(`CONTEXT.md`). El personal da de alta, busca, consulta y edita los equipos;
solo el admin cambia la tarifa diaria (caso de uso «Definir categorías y
tarifas» de `docs/arquitectura/uml.md`). Las categorías están en
[catalogo.md](catalogo.md).

El estado físico y la ubicación declarada no son columnas de `equipos`: los
guarda el módulo seguimiento en `estados_equipo` y `historial_estado`
(ADR 0008). Sus reglas, su API y sus vistas están en la sección 6. El estado
mostrado, que añade «reservado», lo calcula alquileres
([disponibilidad.md](disponibilidad.md)).

## 2. Reglas

Las valida `equipoSchema` de [shared/src/equipos.ts](../shared/src/equipos.ts),
que usan el formulario y la API (ADR 0002):

- Todos los campos son obligatorios y se guardan sin los espacios externos:
  categoría, código interno (hasta 30 caracteres), número de serie (hasta 60) y
  nombre (hasta 100).
- El **código interno** y el **número de serie** son únicos
  (`equipos_codigo_interno_unique` y `equipos_numero_serie_unique`). Distinguen
  mayúsculas: `EXC-001` y `exc-001` son códigos distintos.
- La **tarifa diaria** es un importe en lempiras mayor que 0 con hasta 2
  decimales, guardado en `numeric(12,2)` (ADR 0015). `normalizarTarifa` acepta
  comas en los miles (`4,500.5` → `4500.50`) y rechaza la coma decimal
  (`1500,50`). La API la devuelve como texto con 2 decimales (`"4500.00"`) y las
  vistas la muestran con `formatearLempiras`: `L 4,500.00`. Nunca pasa por
  `float`.
- Cualquier miembro del personal fija la tarifa al dar de alta un equipo. Al
  editar, **solo el admin la cambia**: si un empleado envía una tarifa distinta
  de la guardada, la API responde 403 sin guardar nada. El formulario de un
  empleado la muestra de solo lectura y la envía sin cambios.
- **Alta:** en la misma transacción que crea el equipo, seguimiento registra su
  estado físico `disponible`, su ubicación declarada «Bodega» y la primera fila
  del historial (sin estado anterior, nota «Alta del equipo.») a nombre de quien
  lo registró. Si algo falla, no queda ni el equipo ni su estado.
- Un equipo no se borra: el admin lo da de baja como fuera de servicio
  (ADR 0012) y puede reactivarlo (sección 7).

## 3. API

Todas las rutas exigen sesión (401 `NO_AUTENTICADO`) y las usa cualquier miembro
del personal. Los errores siguen el formato común (ADR 0011).

| Método y ruta          | Cuerpo o consulta                                                       | Respuesta                                                                  |
| ---------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `GET /api/equipos`     | `?pagina=1&limite=20&busqueda=&categoria=<id>&estado=<estado mostrado>` | 200 `{ datos, pagina, limite, total }`, ordenada por código interno        |
| `GET /api/equipos/:id` |                                                                         | 200 equipo, o 404 `NO_ENCONTRADO`                                          |
| `POST /api/equipos`    | `{ categoriaId, codigoInterno, numeroSerie, nombre, tarifaDiaria }`     | 201 equipo, 400 `VALIDACION`, 409 `CODIGO_REPETIDO` o 409 `SERIE_REPETIDA` |
| `PUT /api/equipos/:id` | Los mismos campos                                                       | 200 equipo, 400, 403 `ACCESO_DENEGADO` (tarifa de un empleado), 404, o 409 |

- Cada equipo de la respuesta trae `id`, `categoriaId`, `categoria` (su nombre),
  `codigoInterno`, `numeroSerie`, `nombre`, `tarifaDiaria`, `estadoFisico`,
  `estadoMostrado`, `ubicacionDeclarada` y `creadoEn`.
- `limite` va de 1 a 100 y vale 20 si se omite.
- `busqueda` encuentra el texto en el código interno, el número de serie o el
  nombre, sin distinguir mayúsculas. `%` y `_` se buscan como texto.
- `estado` es un estado mostrado: `disponible`, `reservado`, `alquilado`,
  `en_mantenimiento` o `fuera_de_servicio`. «Reservado» no es un estado
  físico: lo calcula alquileres (ADR 0008, [disponibilidad.md](disponibilidad.md)).
- Los errores de un campo llevan `campos`: `codigoInterno` o `numeroSerie` en un
  409, `tarifaDiaria` en el 403 y `categoriaId` si la categoría no existe (400).

### Interfaz para otros módulos

`backend/src/modules/catalogo/index.ts` exporta, para alquileres, seguimiento y reportes:

- `obtenerEquipo(db, id)`: `{ id, categoriaId, codigoInterno, numeroSerie, nombre, tarifaDiaria }`
  o `null`.
- `obtenerEquipos(db, ids)`: los equipos pedidos que existen, ordenados por id,
  con su tarifa diaria. Alquileres copia esa tarifa en cada línea (ADR 0015).
- `obtenerTodosLosEquipos(db)`: todos los equipos ordenados por código interno,
  con su tarifa diaria. Alquileres los ofrece en el formulario de reserva, sin
  los que están fuera de servicio ([alquileres.md](alquileres.md)).
- `obtenerEquiposConAlta(db)` (JOS-61): todos los equipos ordenados por código
  interno, como `{ id, codigoInterno, nombre, categoriaId, categoria, fechaAlta }`.
  `fechaAlta` es el día del alta en Tegucigalpa; el reporte de utilización
  cuenta los días posibles desde entonces ([reportes.md](reportes.md)).

`backend/src/modules/seguimiento/index.ts` exporta lo que catálogo necesita:

- `registrarAlta(tx, { equipoId, personalId })`: estado inicial del equipo.
  Recibe una transacción (`Transaccion` de `shared/db.ts`), así que no puede
  usarse fuera de la del alta.
- `obtenerEstadosFisicos(db, ids)`: `Map` de id a `{ estadoFisico, ubicacionDeclarada }`.

`backend/src/modules/alquileres/index.ts` exporta lo que catálogo necesita para
el estado mostrado ([disponibilidad.md](disponibilidad.md)):

- `estadosMostrados(db, estadosFisicos)`: `Map` de id al estado mostrado.
- `equiposConEstadoMostrado(db, estado)`: ids de los equipos en ese estado
  mostrado, para el filtro de la lista.

Seguimiento depende de catálogo para verificar los equipos, y alquileres, para
leer los equipos y su tarifa ([c4.md](arquitectura/c4.md)), así que catálogo no
importa ninguno de los dos: declara las interfaces `Seguimiento` y `Alquileres`
que necesita y `app.ts` le pasa esas cuatro funciones al ensamblar los módulos.
Así no hay ciclos (ADR 0001).

Un equipo sin fila en `estados_equipo`, que solo puede existir si se insertó sin
pasar por la API, se muestra como disponible en la bodega, pero no aparece al
filtrar por estado.

## 4. Vistas

Viven en `frontend/src/features/catalogo/equipos/` y sustituyen la página
provisional de Equipos. Los datos llegan con loaders y se guardan con actions
(ADR 0007).

- `/equipos`: tabla con el equipo (sus iniciales, el nombre y el código debajo),
  la categoría, el número de serie, la tarifa diaria en lempiras y el estado
  mostrado. En el teléfono (menos de 40rem), tarjetas con el nombre, el código y
  la categoría, el estado y la tarifa por día, con el mismo enlace al detalle.
  La búsqueda, los filtros de categoría y estado y la página están en la URL;
  los filtros aplicados se ven como chips que se quitan uno a uno o con
  «Limpiar filtros». Sin equipos, un estado vacío ofrece registrar el primero o
  ver todos. Enlaza a «Categorías» y a «Nuevo equipo». Usa los componentes de
  listas de `components/ui` ([layout.md](layout.md), sección 3).
- `/equipos/nuevo` y `/equipos/:id/editar`: formulario con react-hook-form y
  `equipoSchema`, en dos secciones numeradas («Datos del equipo» y «Tarifa»),
  con la tarifa en un campo con el prefijo «L» y la barra de acciones fija al
  pie (JOS-78). Envía los valores ya normalizados. Los errores, locales o de
  la API, aparecen junto a su campo con `aria-describedby` y el foco pasa al
  primero. Para un empleado, la tarifa es de solo lectura con la nota «Solo un
  admin puede cambiar la tarifa diaria.».
- `/equipos/:id`: cabecera de resumen (JOS-78) con el nombre, el estado, el
  código interno y la fecha de alta, y como datos clave la categoría, el número
  de serie, la tarifa diaria y la ubicación declarada. Sus acciones son
  «Editar» y, si el equipo la admite, «Abrir orden de mantenimiento». Debajo,
  el historial de estado (sección 6) y, al lado en escritorio, las órdenes de
  mantenimiento ([mantenimiento.md](mantenimiento.md)), «Actualizar ubicación»
  y la baja o reactivación (sección 7). En móvil todo va en una columna.
- Un equipo que no existe muestra «Equipo no encontrado» dentro del layout. Si
  la sesión caducó, la vista pasa a `/login`.
- Los estilos están en `equipos/equipos.css` y, los del detalle, en
  `equipos/detalle.css`, acotados a `.equipos`.

## 5. Casos de prueba

Automatizados en `frontend/src/features/catalogo/equipos/*.test.tsx` y, los de
la API, en
[routes.test.ts](../backend/src/modules/catalogo/equipos/routes.test.ts),
[catalogo/index.test.ts](../backend/src/modules/catalogo/index.test.ts),
[seguimiento/index.test.ts](../backend/src/modules/seguimiento/index.test.ts) y
[equipos.test.ts](../shared/src/equipos.test.ts).

| ID     | Acción o condición                                                                 | Resultado observable                                                                                                                        |
| ------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| EQU-01 | Abrir `/equipos`.                                                                  | Tabla con el equipo (nombre y código), categoría, serie, tarifa `L 4,500.00` y estado; el nombre abre el detalle.                           |
| EQU-02 | Abrir la lista sin equipos.                                                        | «Aún no hay equipos registrados.» en la región `status`, sin tabla, y «Registrar el primer equipo».                                         |
| EQU-03 | Buscar `EXC`.                                                                      | La URL pasa a `?busqueda=EXC` y la lista muestra las coincidencias, o «Sin resultados» con «Ver todos los equipos».                         |
| EQU-04 | Elegir una categoría y un estado, y buscar.                                        | La URL y la petición llevan `?categoria=1&estado=en_mantenimiento`; solo aparecen esos equipos.                                             |
| EQU-05 | Pulsar «Siguiente» con más de 20 resultados.                                       | «Mostrando 1–20 de 45», la página actual con `aria-current="page"`; se muestra la página 2 de N y se conservan los filtros.                 |
| EQU-06 | Pulsar «Nuevo equipo», o seguir «Categorías».                                      | Se abre el formulario vacío, o la vista de categorías.                                                                                      |
| EQU-07 | Un empleado da de alta un equipo con la tarifa `4,500`.                            | Se envía `4500.00` y se abre el detalle; sin categorías, el formulario avisa que un admin debe crearlas.                                    |
| EQU-08 | Enviar el formulario vacío.                                                        | Cada campo muestra su error, asociado con `aria-describedby`; el foco pasa a Categoría.                                                     |
| EQU-09 | Registrar un código interno que ya existe, o sin conexión.                         | «Ya existe un equipo con este código interno.» junto al campo, con el foco en él; o el aviso de conexión.                                   |
| EQU-10 | Un empleado edita un equipo, o pulsa «Cancelar».                                   | La tarifa es de solo lectura con su nota; al guardar vuelve al detalle con el cambio.                                                       |
| EQU-11 | El admin cambia la tarifa diaria.                                                  | La tarifa es editable y se envía con 2 decimales.                                                                                           |
| EQU-12 | La API rechaza el cambio de tarifa (403).                                          | «Solo un admin puede cambiar la tarifa diaria.» junto a la tarifa, con el foco en ella.                                                     |
| EQU-13 | Abrir el detalle de un equipo.                                                     | Cabecera con estado, código y fecha de alta; datos clave: categoría, serie, tarifa y ubicación; «Editar».                                   |
| EQU-14 | Abrir un equipo que no existe, o con la sesión caducada.                           | «Equipo no encontrado» dentro del layout; o la vista pasa a `/login`.                                                                       |
| EQU-15 | Abrir la lista con búsqueda, categoría y estado, y quitar el chip de la categoría. | Chips «Búsqueda: EXC», «Categoría: Excavadoras» y «Estado: Disponible»; quitar uno lo quita de la URL (y de `pagina`) y actualiza la lista. |
| EQU-16 | Pulsar «Limpiar filtros».                                                          | La URL queda sin filtros, los campos vacíos y la lista completa.                                                                            |
| EQU-17 | Abrir la lista en un teléfono (375 px).                                            | Tarjetas con el nombre, «EXC-001 · Excavadoras», el estado y `L 4,500.00 / día`; el nombre abre el detalle.                                 |
| FRM-01 | Abrir «Nuevo equipo».                                                              | Secciones «Datos del equipo» y «Tarifa» (`fieldset`), la tarifa con el prefijo «L» y «Registrar equipo» y «Cancelar» en la barra fija.      |

La API se prueba contra PostgreSQL real: alta por un empleado con el estado
inicial y el historial a su nombre, 400 por campo, 400 si la categoría no
existe, 409 por código interno o serie repetidos (sin dejar estado ni
historial), lista paginada con filtros de categoría y estado y búsqueda por
código, serie o nombre, 404 con un id inexistente o inválido, edición por un
empleado que conserva la tarifa, cambio de tarifa por el admin y 403 sin cambios
cuando un empleado la cambia.

### Revisión visual

| ID     | Comprobación                                                          | Resultado esperado                                                                                                                           |
| ------ | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| VIS-07 | Revisar la lista, el detalle y el formulario en escritorio y a 320px. | Paleta del layout, foco visible, tabla con desplazamiento horizontal, importes alineados a la derecha y tarifa de solo lectura distinguible. |

**Estado de VIS-07:** completado (JOS-64), en Chrome a 1440, 375 y 320 px. Sin
desbordamiento, foco visible y sin avisos de axe.

## 6. Estado físico, ubicación declarada e historial (JOS-45)

El módulo seguimiento (`backend/src/modules/seguimiento/`) guarda el estado
físico y la ubicación declarada actuales de cada equipo en `estados_equipo`, y
cada cambio en `historial_estado` (ADR 0008). No hay tablas ni migraciones
nuevas.

### Reglas

- Cada cambio de estado físico o de ubicación declarada añade una fila al
  historial con la fecha, el estado anterior, el estado nuevo, la ubicación, la
  nota (opcional) y el miembro del personal responsable. El alta es la única
  fila sin estado anterior.
- Solo se permiten las transiciones del diagrama de estados del equipo
  ([uml.md](arquitectura/uml.md), sección 3), que recoge
  [transiciones.ts](../backend/src/modules/seguimiento/transiciones.ts):

  | Desde               | Puede pasar a                                         |
  | ------------------- | ----------------------------------------------------- |
  | `disponible`        | `alquilado`, `en_mantenimiento`, `fuera_de_servicio`  |
  | `alquilado`         | `disponible`, `en_mantenimiento`, `fuera_de_servicio` |
  | `en_mantenimiento`  | `disponible`, `fuera_de_servicio`                     |
  | `fuera_de_servicio` | `disponible`                                          |

  Cualquier otra, incluida quedarse en el mismo estado, responde 409
  `TRANSICION_NO_PERMITIDA` («Un equipo fuera de servicio no puede pasar a
  alquilado.») y no cambia nada. «Reservado» no es una transición: lo calcula
  alquileres. Pasar a fuera de servicio y salir de él (baja y reactivación) son
  solo del admin: lo comprueban sus rutas (sección 7), porque `cambiarEstado`
  no conoce el rol.

- **Actualizar la ubicación** no cambia el estado: la fila del historial lleva el
  mismo estado anterior y nuevo. Lo puede hacer cualquier miembro del personal,
  en cualquier estado. La ubicación es obligatoria (hasta 200 caracteres) y la
  nota opcional (hasta 500); las valida `ubicacionSchema` de
  [shared/src/seguimiento.ts](../shared/src/seguimiento.ts), y una nota vacía
  se guarda como `null`.
- **El historial no se edita ni se borra.** La API no ofrece rutas para hacerlo
  y, además, `historial_estado` solo tiene políticas RLS de `SELECT` e
  `INSERT` para el rol de la API
  ([rls.test.ts](../backend/src/test/rls.test.ts)).
- Cada cambio se hace en una transacción con la fila de `estados_equipo`
  bloqueada (`SELECT … FOR UPDATE`), así que dos cambios simultáneos no parten
  del mismo estado anterior. Un equipo sin fila en `estados_equipo` se trata
  como disponible en la bodega, igual que lo muestra catálogo.

### API

Exigen sesión (401) y las usa cualquier miembro del personal. Los errores siguen
el formato común (ADR 0011).

| Método y ruta                    | Cuerpo o consulta      | Respuesta                                                                      |
| -------------------------------- | ---------------------- | ------------------------------------------------------------------------------ |
| `GET /api/equipos/:id/historial` | `?pagina=1&limite=20`  | 200 `{ datos, pagina, limite, total }`, del más reciente al más antiguo, o 404 |
| `PUT /api/equipos/:id/ubicacion` | `{ ubicacion, nota? }` | 200 con la fila nueva del historial, 400 `VALIDACION` o 404 `NO_ENCONTRADO`    |

- Cada fila trae `id`, `estadoAnterior` (`null` en el alta), `estadoNuevo`,
  `ubicacion`, `nota`, `personal` (nombre completo del responsable) y
  `creadoEn`. Los cambios de una misma transacción comparten la fecha y se
  ordenan por id.
- Las rutas de seguimiento se montan en `app.ts` antes que las de catálogo bajo
  `/api/equipos` y exigen la sesión ruta por ruta, así que el resto de
  peticiones pasa a catálogo sin comprobarla dos veces.

### Interfaz para otros módulos

`backend/src/modules/seguimiento/index.ts` exporta además, para alquileres
(entrega y devolución) y mantenimiento:

- `cambiarEstado(conexion, { equipoId, estadoNuevo, ubicacion, nota, personalId })`:
  acepta la conexión o una transacción externa (`Conexion` de
  `shared/db.ts`). Abre su propia transacción, anidada como `SAVEPOINT` si
  recibe una, así que si la de quien llama se revierte, el cambio también.
  Lanza 404 `NO_ENCONTRADO` si el equipo no existe y 409
  `TRANSICION_NO_PERMITIDA` si el diagrama no permite la transición.

Seguimiento comprueba que el equipo existe con `obtenerEquipo` de catálogo, que
ahora acepta también una transacción, y lee el nombre de cada responsable con
`nombresDelPersonal(db, ids)` de auth. No depende de alquileres.

### Vistas

En `/equipos/:id`, debajo de la cabecera de resumen:

- **Actualizar ubicación:** formulario con react-hook-form y `ubicacionSchema`,
  con «Nueva ubicación» y «Nota (opcional)». Se envía con un fetcher a la action
  de la ruta del detalle, sin salir de ella. Los errores, locales o de la API,
  aparecen junto a su campo con `aria-describedby` y el foco pasa al primero.
  Al guardar, el detalle y el historial se vuelven a cargar, el formulario se
  vacía y una región `role="status"` anuncia «Ubicación actualizada.».
- **Historial de estado:** línea de tiempo (`ol`, JOS-78), del cambio más
  reciente al más antiguo. Cada cambio lleva un punto del color del estado
  nuevo, el estado nuevo, el anterior si cambió («Antes: Disponible»), la
  ubicación, la nota, la fecha y hora (zona America/Tegucigalpa) y el
  responsable («· por Ana López»). La página está en la URL (`?pagina=`), con
  «Anterior» y «Siguiente».

### Casos de prueba

Automatizados en
[EquipoSeguimiento.test.tsx](../frontend/src/features/catalogo/equipos/EquipoSeguimiento.test.tsx)
y, los del backend, en
[transiciones.test.ts](../backend/src/modules/seguimiento/transiciones.test.ts),
[seguimiento/index.test.ts](../backend/src/modules/seguimiento/index.test.ts),
[seguimiento/routes.test.ts](../backend/src/modules/seguimiento/routes.test.ts),
[auth/index.test.ts](../backend/src/modules/auth/index.test.ts) y
[seguimiento.test.ts](../shared/src/seguimiento.test.ts).

| ID     | Acción o condición                                       | Resultado observable                                                                                |
| ------ | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| SEG-01 | Abrir el detalle de un equipo con cambios registrados.   | Línea de tiempo del más reciente al más antiguo, con estados, ubicación, nota, fecha y responsable. |
| SEG-02 | Pulsar «Siguiente» en un historial de más de 20 cambios. | La URL pasa a `?pagina=2`, se pide esa página y aparece «Anterior».                                 |
| SEG-03 | Abrir un equipo sin cambios registrados.                 | «Aún no hay cambios registrados.» sin línea de tiempo.                                              |
| SEG-04 | Pulsar «Actualizar ubicación» con el campo vacío.        | Error junto a «Nueva ubicación», con el foco en él; no se llama a la API.                           |
| SEG-05 | Guardar una ubicación con nota.                          | Se envían sin espacios externos; «Ubicación actualizada.», formulario vacío y la fila nueva arriba. |
| SEG-06 | La API rechaza la ubicación, o no hay conexión.          | El error junto al campo con el foco en él, o el aviso de conexión conservando lo escrito.           |
| SEG-07 | Leer el historial con un lector de pantalla.             | Una sola región «Historial de estado», con una lista ordenada (`ol`) del mismo nombre y sin tabla.  |

Del backend, contra PostgreSQL real: las 16 combinaciones de estados en la
tabla de transiciones; `cambiarEstado` con y sin transacción externa, el 409
de una transición no permitida o del mismo estado sin cambiar nada, la
reversión junto con la transacción externa, el 404 y el equipo sin estado
registrado; la ubicación actualizada sin cambiar el estado, con su fila en el
historial a nombre de quien la cambió; la nota vacía como `null`; el 400 por
campo; el 404 con un id inexistente o inválido; el historial ordenado, paginado
y con el alta hecha por la API; que no hay ruta para borrarlo; y que las rutas
de catálogo siguen respondiendo.

### Revisión visual

| ID     | Comprobación                                                                               | Resultado esperado                                                                        |
| ------ | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| VIS-08 | Revisar el detalle con el formulario de ubicación y el historial, en escritorio y a 320px. | Secciones separadas, foco visible, línea de tiempo del historial y notas largas partidas. |

**Estado de VIS-08:** completado (JOS-64), como VIS-07. La región de la tabla
repetía el nombre de la sección «Historial de estado»; ahora se llama «Tabla
del historial de estado» (SEG-07). Desde JOS-78 el historial es una línea de
tiempo y ya no tiene tabla; SEG-07 comprueba la lista ordenada.

## 7. Baja y reactivación (JOS-46)

Un admin da de baja un equipo pasándolo a **fuera de servicio** (`CONTEXT.md`):
deja de poder alquilarse, pero conserva su historial (borrado lógico,
ADR 0012). Solo un admin lo reactiva, y vuelve a estar disponible en la bodega.
Las dos acciones usan `cambiarEstado` de seguimiento, así que respetan el
diagrama de estados y quedan en el historial. No hay tablas ni migraciones
nuevas.

### Reglas

- **Solo el admin.** Las rutas exigen la sesión y el rol admin
  (`requiereRol('admin')`, como categorías y personal): un empleado recibe 403
  `ACCESO_DENEGADO` sin que cambie nada, y la vista no le muestra las acciones.
- **Baja:** desde `disponible`, `alquilado` o `en_mantenimiento`, las tres
  transiciones a `fuera_de_servicio` del diagrama. El **motivo es obligatorio**
  (hasta 500 caracteres) y queda como nota del historial. El equipo se queda en
  la ubicación declarada donde estaba, que se lee con su fila bloqueada. Un
  equipo que ya está fuera de servicio responde 409 `TRANSICION_NO_PERMITIDA`.
- **Reactivación:** solo desde `fuera_de_servicio`, la única transición que sale
  de él. El equipo pasa a `disponible` con la ubicación «Bodega». La nota es
  opcional (hasta 500 caracteres; vacía se guarda como `null`). En cualquier
  otro estado responde 409 `TRANSICION_NO_PERMITIDA` («Solo se reactiva un
  equipo fuera de servicio; este está alquilado.»), aunque el diagrama permita
  pasar a disponible, porque eso es la devolución o el cierre de una orden de
  mantenimiento.
- Las validan `bajaSchema` y `reactivacionSchema` de
  [shared/src/seguimiento.ts](../shared/src/seguimiento.ts).
- **Pendiente de JOS-47 (alquileres):** que un equipo fuera de servicio no
  aparezca al crear un alquiler, y el aviso al admin con la lista de reservas
  futuras afectadas antes de confirmar la baja. El módulo alquileres aún no
  existe; la confirmación de la baja es el lugar donde se mostrará esa lista.

### API

Exigen sesión (401) y el rol admin (403). Los errores siguen el formato común
(ADR 0011).

| Método y ruta                        | Cuerpo       | Respuesta                                                                                            |
| ------------------------------------ | ------------ | ---------------------------------------------------------------------------------------------------- |
| `POST /api/equipos/:id/baja`         | `{ motivo }` | 200 `{ estadoFisico: 'fuera_de_servicio', ubicacionDeclarada }`, 400 `VALIDACION`, 403, 404 o 409    |
| `POST /api/equipos/:id/reactivacion` | `{ nota? }`  | 200 `{ estadoFisico: 'disponible', ubicacionDeclarada: 'Bodega' }`, 400 `VALIDACION`, 403, 404 o 409 |

- La reactivación acepta una petición sin cuerpo.
- Se montan con las demás rutas de seguimiento, antes que las de catálogo.

### Vistas

En `/equipos/:id`, solo para el admin, una tarjeta en la columna lateral,
debajo de «Actualizar ubicación». Se envía con un fetcher a las actions de
`/equipos/:id/baja` y `/equipos/:id/reactivacion`, que no tienen vista propia,
sin salir del detalle. Al terminar, el detalle y el historial se vuelven a
cargar y una región `role="status"` anuncia el resultado.

- **Dar de baja** (equipo disponible, alquilado o en mantenimiento): explica qué
  ocurre y pide el «Motivo de la baja» con react-hook-form. El primer envío
  válido no llama a la API: muestra la confirmación «Confirmar la baja» con el
  nombre del equipo, «Confirmar baja» y «Cancelar», y lleva el foco a
  «Confirmar baja». «Cancelar» vuelve al botón «Dar de baja» conservando el
  motivo. Al confirmar se anuncia «Equipo dado de baja.» y la sección pasa a
  «Reactivar equipo».
- **Reactivar equipo** (equipo fuera de servicio): «Nota de la reactivación
  (opcional)» y «Reactivar». Se anuncia «Equipo reactivado.» y la sección vuelve
  a «Dar de baja».
- Los errores de un campo aparecen junto a él con `aria-describedby` y el foco
  pasa al primero; un 409 o la falta de conexión se muestran en un aviso
  `role="alert"` conservando lo escrito.

### Casos de prueba

Automatizados en
[EquipoBaja.test.tsx](../frontend/src/features/catalogo/equipos/EquipoBaja.test.tsx)
y, los del backend, en
[seguimiento/routes.test.ts](../backend/src/modules/seguimiento/routes.test.ts)
y [seguimiento.test.ts](../shared/src/seguimiento.test.ts).

| ID     | Acción o condición                                          | Resultado observable                                                                                                    |
| ------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| BAJ-01 | Un empleado abre el detalle de un equipo.                   | No ve «Dar de baja» ni «Reactivar».                                                                                     |
| BAJ-02 | El admin pulsa «Dar de baja» sin motivo.                    | Error junto a «Motivo de la baja», con el foco en él; no se llama a la API.                                             |
| BAJ-03 | El admin escribe el motivo, pulsa «Dar de baja» y confirma. | Antes de confirmar no se llama a la API; se envía el motivo sin espacios, «Equipo dado de baja.» y «Fuera de servicio». |
| BAJ-04 | Pulsar «Cancelar» en la confirmación.                       | Vuelve «Dar de baja» con el foco y el motivo escrito; no se llama a la API.                                             |
| BAJ-05 | La API rechaza la baja (409).                               | El mensaje de la API en un aviso; el motivo se conserva.                                                                |
| BAJ-06 | El admin reactiva un equipo fuera de servicio con una nota. | Se envía la nota, «Equipo reactivado.», el estado pasa a «Disponible» y vuelve «Dar de baja».                           |
| BAJ-07 | Reactivar sin conexión.                                     | El aviso de conexión; el estado sigue «Fuera de servicio».                                                              |

Del backend, contra PostgreSQL real: la baja por el admin desde disponible,
alquilado y en mantenimiento, conservando la ubicación y con el motivo en el
historial a su nombre; el 400 sin motivo; el 409 de un equipo ya fuera de
servicio; el 404 con un id inexistente o inválido; la reactivación a disponible
en la bodega con su fila en el historial, también sin cuerpo; el 409 al
reactivar un equipo que no está fuera de servicio; el 400 con una nota
demasiado larga; y, en las dos rutas, el 403 de un empleado sin cambiar nada y
el 401 sin sesión.

### Revisión visual

| ID     | Comprobación                                                                 | Resultado esperado                                                                                       |
| ------ | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| VIS-09 | Revisar la baja, su confirmación y la reactivación, en escritorio y a 320px. | Botón de baja y confirmación en el color de error, foco visible, botones apilados sin desbordar a 320px. |

**Estado de VIS-09:** completado (JOS-64), como VIS-07, con la confirmación de
baja abierta y con «Reactivar».
