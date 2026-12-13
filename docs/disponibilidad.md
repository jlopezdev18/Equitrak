# Alquileres: estado mostrado y disponibilidad

**Card:** JOS-48. **Estado:** implementado con pruebas automatizadas; revisión
visual completada (DIS-07, JOS-64).

## 1. Objetivo

Solo se guarda el **estado físico** de cada equipo (`CONTEXT.md`, ADR 0008). El
personal ve el **estado mostrado**: el estado físico, o «reservado» cuando un
equipo disponible tiene una reserva futura. Lo calcula el módulo alquileres,
que conoce las reservas, a partir del estado físico que le da seguimiento.

Esta card calcula el estado mostrado, lo muestra en la lista y el detalle de
equipos, expone los equipos libres en un rango de fechas y hace que el
formulario de reserva solo ofrezca, en cada línea, los equipos libres en sus
fechas. La reserva está en [alquileres.md](alquileres.md) y los equipos, en
[equipos.md](equipos.md).

## 2. Reglas

### Estado mostrado

`estadoMostrado` de
[estado-mostrado.ts](../backend/src/modules/alquileres/estado-mostrado.ts) es
una función pura. Devuelve el primero que se cumpla:

1. fuera de servicio
2. en mantenimiento
3. alquilado
4. reservado, si el equipo está disponible y tiene una reserva futura
5. disponible

Así, un equipo alquilado ahora y reservado para la semana siguiente se muestra
«Alquilado», y uno en mantenimiento con reservas, «En mantenimiento». Los
valores, en el orden en que se muestran, están en `estadosMostrados` de
[shared/src/disponibilidad.ts](../shared/src/disponibilidad.ts).

### Reserva futura

Una **reserva futura** es una línea de alquiler en estado `reservada` cuya fecha
de fin es hoy o posterior, con hoy en America/Tegucigalpa (`hoyEnTegucigalpa`,
ADR 0011):

- **Una línea reservada en curso cuenta.** Si su fecha de inicio ya llegó, o es
  hoy, pero aún no se entregó, el equipo se muestra «Reservado»: el cliente lo
  espera y la línea sigue bloqueando esos días. Deja de contar al entregarse
  (JOS-51), porque la línea pasa a `entregada` y el equipo a alquilado.
- **Una línea reservada que ya terminó no cuenta.** Si su fecha de fin pasó sin
  entregarse, el equipo vuelve a mostrarse «Disponible».
- **Solo cuenta el estado de la línea.** Las líneas canceladas, devueltas o
  entregadas no hacen que un equipo se muestre reservado: cuando se cancela la
  última reserva de un equipo y su línea queda `cancelada` (la cancelación
  llega con JOS-50), el equipo vuelve a mostrarse «Disponible». Un alquiler
  entregado con otra línea aún reservada sí cuenta para el equipo de esa línea;
  por eso se mira la línea y no el estado del alquiler.

### Disponibilidad en un rango de fechas

Un equipo está **libre** entre dos fechas, ambas incluidas, si:

- no está fuera de servicio, y
- no tiene una línea `reservada` o `entregada` con algún día en común con el
  rango. Son las mismas líneas que rechaza la restricción de exclusión
  `lineas_alquiler_sin_solapes` (ADR 0004): una línea que termina el primer día
  del rango, o empieza el último, lo ocupa.

Un equipo alquilado o en mantenimiento ahora puede estar libre en fechas
futuras, igual que al reservar ([alquileres.md](alquileres.md)). Las líneas
canceladas o devueltas no ocupan sus fechas.

La consulta solo orienta al formulario: al reservar, la restricción de
exclusión sigue siendo la que garantiza que no haya solapes, también entre dos
reservas simultáneas.

## 3. API

Todas las rutas exigen sesión (401 `NO_AUTENTICADO`) y las usa cualquier
miembro del personal. Los errores siguen el formato común (ADR 0011).

| Método y ruta                  | Consulta                                | Respuesta                                                 |
| ------------------------------ | --------------------------------------- | --------------------------------------------------------- |
| `GET /api/equipos/disponibles` | `?desde=AAAA-MM-DD&hasta=AAAA-MM-DD`    | 200 `[{ id, codigoInterno, nombre, tarifaDiaria }]` o 400 |
| `GET /api/equipos`             | `?estado=<estado mostrado>` y los demás | 200 página de equipos, cada uno con `estadoMostrado`      |
| `GET /api/equipos/:id`         |                                         | 200 equipo con `estadoMostrado`, o 404                    |

- `disponibles` devuelve los equipos libres ordenados por código interno, con
  su tarifa diaria vigente: la misma forma que los equipos de
  `GET /api/alquileres/opciones`.
- Las fechas las valida `rangoDeFechasSchema` de `shared`. Una fecha que falta
  o no existe responde 400 `VALIDACION` con `campos.desde` o `campos.hasta`
  («Indique la fecha de inicio como AAAA-MM-DD.»), y una fecha de fin anterior
  a la de inicio, con `campos.hasta`.
- Cada equipo de la lista, del detalle, del alta y de la edición trae
  `estadoMostrado` junto a `estadoFisico`. Las acciones que dependen del estado
  real, como la baja y la reactivación, siguen usando `estadoFisico`.
- El filtro `estado` de la lista acepta los cinco estados mostrados:
  `reservado` devuelve los equipos disponibles con una reserva futura, y
  `disponible`, los que no la tienen.

### Dependencias entre módulos

Alquileres ya depende de catálogo para leer los equipos y su tarifa
([c4.md](arquitectura/c4.md)), así que catálogo no puede importar alquileres sin
crear un ciclo (ADR 0001). Las opciones eran:

- **Componer la lista de equipos en alquileres:** alquileres tendría que repetir
  la búsqueda, los filtros y la paginación de catálogo, y `/api/equipos`
  quedaría repartida entre dos módulos que hacen lo mismo.
- **Que catálogo importe `alquileres/index.ts`:** crea el ciclo catálogo ↔
  alquileres.
- **Que catálogo reciba las funciones de alquileres (elegida):** es lo que ya
  hace con seguimiento. Catálogo declara la interfaz `Alquileres` que necesita,
  con `estadosMostrados(db, estadosFisicos)` y `equiposConEstadoMostrado(db,
estado)`, y `app.ts` le pasa las de `alquileres/index.ts` al ensamblar los
  módulos. Catálogo sigue siendo dueño de `/api/equipos` y no importa
  alquileres, así que no hay ciclo.

La ruta `GET /api/equipos/disponibles` es de alquileres, que conoce las
líneas: `app.ts` la monta bajo `/api/equipos` después de seguimiento y antes de
catálogo, que tomaría `disponibles` por un id. Alquileres lee los equipos con
`obtenerTodosLosEquipos` de catálogo y el estado físico con
`equiposConEstado` de seguimiento.

## 4. Vistas

- **Lista de equipos** (`/equipos`): la columna «Estado» muestra el estado
  mostrado, con «Reservado» en su propio color, y el filtro «Estado» ofrece
  Disponible, Reservado, Alquilado, En mantenimiento y Fuera de servicio.
- **Detalle del equipo** (`/equipos/:id`): «Estado» muestra el estado mostrado.
  El historial de estado sigue mostrando los estados físicos, que son los que
  cambian.
- **Formulario de reserva** (`/alquileres/nuevo`): cuando una línea tiene sus
  dos fechas y forman un rango válido, la línea pide los equipos libres a la
  ruta sin vista `/alquileres/nuevo/disponibles` con un fetcher
  (`useEquiposLibres`), y su lista «Equipo» solo ofrece esos.
  - La consulta se hace al cambiar una fecha, en su manejador; la lista se
    calcula en el render. Mientras no hay respuesta para esas fechas, o si la
    consulta falla, la línea ofrece todos los equipos reservables: la API vuelve
    a comprobarlo al reservar.
  - Si el equipo elegido no está libre en las fechas nuevas, la línea lo
    conserva y muestra junto a él «El equipo ya está reservado o entregado en
    esas fechas.», el mismo aviso que daría la API.
  - Si ningún equipo está libre, la línea lo avisa.

## 5. Casos de prueba

Automatizados en
[EquiposPage.test.tsx](../frontend/src/features/catalogo/equipos/EquiposPage.test.tsx),
[EquipoDetallePage.test.tsx](../frontend/src/features/catalogo/equipos/EquipoDetallePage.test.tsx)
y [ReservaForm.test.tsx](../frontend/src/features/alquileres/ReservaForm.test.tsx).

| ID     | Acción o condición                                               | Resultado observable                                                                                  |
| ------ | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| DIS-01 | Abrir `/equipos` con un equipo disponible que tiene una reserva. | Su estado se muestra «Reservado».                                                                     |
| DIS-02 | Elegir «Reservado» en el filtro «Estado» y buscar.               | El filtro ofrece los cinco estados mostrados y se pide `?estado=reservado`.                           |
| DIS-03 | Abrir el detalle de un equipo disponible que tiene una reserva.  | «Estado» muestra «Reservado».                                                                         |
| DIS-04 | Elegir las fechas de una línea.                                  | Se piden los equipos libres en esas fechas y la línea solo ofrece esos; otra línea sin fechas, todos. |
| DIS-05 | Elegir un equipo y unas fechas en que no está libre.             | El aviso aparece junto al equipo, que queda marcado como inválido; al elegir uno libre, desaparece.   |
| DIS-06 | Elegir unas fechas en que ningún equipo está libre.              | «Ningún equipo está libre en esas fechas.» en la línea, y solo la opción «Elija un equipo…».          |

Del backend, contra PostgreSQL real, en
[estado-mostrado.test.ts](../backend/src/modules/alquileres/estado-mostrado.test.ts),
[disponibilidad/service.test.ts](../backend/src/modules/alquileres/disponibilidad/service.test.ts),
[disponibilidad/routes.test.ts](../backend/src/modules/alquileres/disponibilidad/routes.test.ts),
[catalogo/equipos/routes.test.ts](../backend/src/modules/catalogo/equipos/routes.test.ts)
y [disponibilidad.test.ts](../shared/src/disponibilidad.test.ts):

- **Cada regla de prioridad:** fuera de servicio, en mantenimiento y alquilado
  con y sin reserva futura; disponible con reserva, reservado; y disponible sin
  ella, disponible.
- Un equipo disponible con una reserva futura se muestra reservado, y uno
  alquilado ahora y reservado la semana siguiente, alquilado.
- Al cancelar su última reserva (la línea pasa a `cancelada` en la base), el
  equipo vuelve a mostrarse disponible; con otra reserva aún activa, sigue
  reservado.
- Una línea reservada que empezó sin entregarse, que termina hoy o que empieza
  hoy cuenta; una que terminó ayer o una devuelta, no.
- El filtro por estado mostrado reparte los equipos disponibles entre
  `disponible` y `reservado`, y respeta los demás estados.
- `disponibles` excluye los equipos con líneas reservadas o entregadas
  solapadas, incluidas las que terminan el primer día del rango o empiezan el
  último, y los fuera de servicio; incluye los que tienen líneas canceladas o
  devueltas, y los alquilados o en mantenimiento ahora. Responde 400 sin
  fechas, con una fecha que no existe o con el fin antes del inicio, y 401 sin
  sesión.
- La lista, el detalle y el alta de equipos devuelven `estadoMostrado`.

### Revisión visual

| ID     | Comprobación                                                                      | Resultado esperado                                                                                   |
| ------ | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| DIS-07 | Revisar «Reservado» en la lista y el detalle, y los avisos de una línea, a 320px. | Etiqueta legible con su color y su texto, aviso a todo el ancho de la línea, sin desbordar en móvil. |

**Estado de DIS-07:** completado (JOS-64), en Chrome a 1440, 375 y 320 px, en
`/equipos?estado=reservado` y en el detalle de un alquiler reservado. La
etiqueta se lee con su texto y sin desbordar.

## 6. Pendientes

- **Alquileres vencidos:** una línea entregada cuya fecha de fin ya pasó sin
  devolverse no ocupa los días siguientes, aunque el equipo siga en la obra. El
  estado mostrado sí lo muestra alquilado, porque su estado físico lo es. La
  lista de vencidos llega con JOS-49; conviene decidir allí si la
  disponibilidad debe tratar una línea vencida como ocupada hasta hoy.
- **Líneas reservadas que no se entregaron:** una línea reservada cuya fecha de
  fin pasó sigue en estado `reservada`. No cuenta como reserva futura ni ocupa
  días futuros, pero queda pendiente decidir si se cancela sola (JOS-50 o
  JOS-51).
