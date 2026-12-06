# Catálogo: equipos

**Card:** JOS-44. **Estado:** implementado con pruebas automatizadas; revisión
visual pendiente (VIS-07).

## 1. Objetivo

Un **equipo** es una unidad física e individual de maquinaria, identificada por
su código interno y su número de serie, con su propia tarifa diaria
(`CONTEXT.md`). El personal da de alta, busca, consulta y edita los equipos;
solo el admin cambia la tarifa diaria (caso de uso «Definir categorías y
tarifas» de `docs/arquitectura/uml.md`). Las categorías están en
[catalogo.md](catalogo.md).

El estado físico y la ubicación declarada no son columnas de `equipos`: los
guarda el módulo seguimiento en `estados_equipo` y `historial_estado`
(ADR 0008). Su gestión completa (cambiar de estado, actualizar la ubicación y
ver el historial) llega con JOS-45.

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
- Un equipo no se borra: se da de baja como fuera de servicio (ADR 0012), con
  JOS-45.

## 3. API

Todas las rutas exigen sesión (401 `NO_AUTENTICADO`) y las usa cualquier miembro
del personal. Los errores siguen el formato común (ADR 0011).

| Método y ruta          | Cuerpo o consulta                                                     | Respuesta                                                                  |
| ---------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `GET /api/equipos`     | `?pagina=1&limite=20&busqueda=&categoria=<id>&estado=<estado físico>` | 200 `{ datos, pagina, limite, total }`, ordenada por código interno        |
| `GET /api/equipos/:id` |                                                                       | 200 equipo, o 404 `NO_ENCONTRADO`                                          |
| `POST /api/equipos`    | `{ categoriaId, codigoInterno, numeroSerie, nombre, tarifaDiaria }`   | 201 equipo, 400 `VALIDACION`, 409 `CODIGO_REPETIDO` o 409 `SERIE_REPETIDA` |
| `PUT /api/equipos/:id` | Los mismos campos                                                     | 200 equipo, 400, 403 `ACCESO_DENEGADO` (tarifa de un empleado), 404, o 409 |

- Cada equipo de la respuesta trae `id`, `categoriaId`, `categoria` (su nombre),
  `codigoInterno`, `numeroSerie`, `nombre`, `tarifaDiaria`, `estadoFisico`,
  `ubicacionDeclarada` y `creadoEn`.
- `limite` va de 1 a 100 y vale 20 si se omite.
- `busqueda` encuentra el texto en el código interno, el número de serie o el
  nombre, sin distinguir mayúsculas. `%` y `_` se buscan como texto.
- `estado` es uno de `disponible`, `alquilado`, `en_mantenimiento` o
  `fuera_de_servicio`. «Reservado» no es un estado físico: lo calculará
  alquileres (ADR 0008).
- Los errores de un campo llevan `campos`: `codigoInterno` o `numeroSerie` en un
  409, `tarifaDiaria` en el 403 y `categoriaId` si la categoría no existe (400).

### Interfaz para otros módulos

`backend/src/modules/catalogo/index.ts` exporta, para alquileres y seguimiento:

- `obtenerEquipo(db, id)`: `{ id, categoriaId, codigoInterno, numeroSerie, nombre, tarifaDiaria }`
  o `null`.
- `obtenerEquipos(db, ids)`: los equipos pedidos que existen, ordenados por id,
  con su tarifa diaria. Alquileres copia esa tarifa en cada línea (ADR 0015).

`backend/src/modules/seguimiento/index.ts` exporta lo que catálogo necesita:

- `registrarAlta(tx, { equipoId, personalId })`: estado inicial del equipo.
  Recibe una transacción (`Transaccion` de `shared/db.ts`), así que no puede
  usarse fuera de la del alta.
- `obtenerEstadosFisicos(db, ids)`: `Map` de id a `{ estadoFisico, ubicacionDeclarada }`.
- `equiposConEstado(db, estado)`: ids de los equipos en ese estado físico.

Seguimiento depende de catálogo para verificar los equipos
([c4.md](arquitectura/c4.md)), así que catálogo no importa seguimiento: declara
la interfaz `Seguimiento` que necesita y `app.ts` le pasa esas tres funciones al
ensamblar los módulos. Así no hay ciclo entre ellos (ADR 0001).

Un equipo sin fila en `estados_equipo`, que solo puede existir si se insertó sin
pasar por la API, se muestra como disponible en la bodega, pero no aparece al
filtrar por estado.

## 4. Vistas

Viven en `frontend/src/features/catalogo/equipos/` y sustituyen la página
provisional de Equipos. Los datos llegan con loaders y se guardan con actions
(ADR 0007).

- `/equipos`: tabla con código, nombre, categoría, número de serie, tarifa
  diaria en lempiras y estado físico. La búsqueda, los filtros de categoría y
  estado y la página están en la URL. Enlaza a «Categorías» y a «Nuevo equipo».
- `/equipos/nuevo` y `/equipos/:id/editar`: formulario con react-hook-form y
  `equipoSchema`. Envía los valores ya normalizados. Los errores, locales o de
  la API, aparecen junto a su campo con `aria-describedby` y el foco pasa al
  primero. Para un empleado, la tarifa es de solo lectura con la nota «Solo un
  admin puede cambiar la tarifa diaria.».
- `/equipos/:id`: código interno, número de serie, categoría, tarifa diaria,
  estado, ubicación declarada y fecha de alta, con «Editar».
- Un equipo que no existe muestra «Equipo no encontrado» dentro del layout. Si
  la sesión caducó, la vista pasa a `/login`.
- Los estilos están en `equipos/equipos.css`, acotados a `.equipos`.

## 5. Casos de prueba

Automatizados en `frontend/src/features/catalogo/equipos/*.test.tsx` y, los de
la API, en
[routes.test.ts](../backend/src/modules/catalogo/equipos/routes.test.ts),
[catalogo/index.test.ts](../backend/src/modules/catalogo/index.test.ts),
[seguimiento/index.test.ts](../backend/src/modules/seguimiento/index.test.ts) y
[equipos.test.ts](../shared/src/equipos.test.ts).

| ID     | Acción o condición                                         | Resultado observable                                                                                      |
| ------ | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| EQU-01 | Abrir `/equipos`.                                          | Tabla con código, nombre, categoría, serie, tarifa `L 4,500.00` y estado; el nombre abre el detalle.      |
| EQU-02 | Abrir la lista sin equipos.                                | «Aún no hay equipos registrados.» sin tabla.                                                              |
| EQU-03 | Buscar `EXC`.                                              | La URL pasa a `?busqueda=EXC` y la lista muestra las coincidencias o un aviso.                            |
| EQU-04 | Elegir una categoría y un estado, y buscar.                | La URL y la petición llevan `?categoria=1&estado=en_mantenimiento`; solo aparecen esos equipos.           |
| EQU-05 | Pulsar «Siguiente» con más de 20 resultados.               | Se muestra la página 2 de N y se conservan los filtros.                                                   |
| EQU-06 | Pulsar «Nuevo equipo», o seguir «Categorías».              | Se abre el formulario vacío, o la vista de categorías.                                                    |
| EQU-07 | Un empleado da de alta un equipo con la tarifa `4,500`.    | Se envía `4500.00` y se abre el detalle; sin categorías, el formulario avisa que un admin debe crearlas.  |
| EQU-08 | Enviar el formulario vacío.                                | Cada campo muestra su error, asociado con `aria-describedby`; el foco pasa a Categoría.                   |
| EQU-09 | Registrar un código interno que ya existe, o sin conexión. | «Ya existe un equipo con este código interno.» junto al campo, con el foco en él; o el aviso de conexión. |
| EQU-10 | Un empleado edita un equipo, o pulsa «Cancelar».           | La tarifa es de solo lectura con su nota; al guardar vuelve al detalle con el cambio.                     |
| EQU-11 | El admin cambia la tarifa diaria.                          | La tarifa es editable y se envía con 2 decimales.                                                         |
| EQU-12 | La API rechaza el cambio de tarifa (403).                  | «Solo un admin puede cambiar la tarifa diaria.» junto a la tarifa, con el foco en ella.                   |
| EQU-13 | Abrir el detalle de un equipo.                             | Código, serie, categoría, tarifa en lempiras, estado, ubicación declarada y fecha de alta, con «Editar».  |
| EQU-14 | Abrir un equipo que no existe, o con la sesión caducada.   | «Equipo no encontrado» dentro del layout; o la vista pasa a `/login`.                                     |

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

**Estado de VIS-07:** pendiente. jsdom no aplica el CSS, así que las pruebas
comprueban el comportamiento pero no la apariencia.
