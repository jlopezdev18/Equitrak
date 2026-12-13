# Dashboard del personal

**Card:** JOS-59. **Estado:** implementado con pruebas automatizadas; revisión
visual completada (DASH-07, JOS-64).

## 1. Objetivo

El dashboard es la primera pantalla tras iniciar sesión. El personal ve ahí,
sin SMS (ADR 0009), los **alquileres vencidos** y el trabajo del día:

- El número de equipos en cada **estado mostrado**: disponible, reservado,
  alquilado, en mantenimiento y fuera de servicio.
- Las líneas vencidas, con su cliente, su equipo, su obra y sus días de atraso.
- Las **entregas** y **devoluciones** previstas para hoy y mañana.

Cada elemento enlaza a su detalle: un total, a la lista de equipos filtrada por
ese estado, y cada línea, al detalle de su alquiler.

## 2. Reglas

- **Hoy** es el día en America/Tegucigalpa (`hoyEnTegucigalpa`, ADR 0011),
  aunque el servidor corra en UTC: a las 21:00 del 11 de marzo en Tegucigalpa,
  hoy sigue siendo el 11 y mañana, el 12. La API calcula hoy una sola vez y lo
  usa en todas las secciones, y devuelve las dos fechas para que la vista no las
  calcule con la zona horaria del navegador.
- **Equipos por estado:** cada total es el número de ids que devuelve
  `equiposConEstadoMostrado`, la misma función que filtra la lista de equipos
  (`GET /api/equipos?estado=`). Así, cada total coincide con el de la lista
  filtrada ([disponibilidad.md](disponibilidad.md)).
- **Vencidos:** las líneas de `lineasVencidas` (ADR 0008, `CONTEXT.md`):
  entregadas y con la fecha de fin antes de hoy. Se listan **por línea**, porque
  cada una tiene su equipo y sus días de atraso, de la más atrasada a la menos
  (a igual atraso, por id). Un alquiler con dos líneas vencidas aparece dos
  veces, una por equipo.
- **Entregas previstas:** líneas reservadas cuya fecha de inicio es hoy o
  mañana. Una reserva que empezó ayer sin entregarse no aparece aquí; la lista
  de alquileres la sigue mostrando reservada.
- **Devoluciones previstas:** líneas entregadas cuya fecha de fin es hoy o
  mañana. Las que ya vencieron están en «Alquileres vencidos».
- Las líneas canceladas y las devueltas no aparecen en ninguna sección.

**Quién lo ve:** cualquier miembro del personal con sesión, admin o empleado.

## 3. API

`GET /api/dashboard` exige sesión (`requiereSesion`; 401 sin ella) y responde
200 con `Dashboard` ([shared/src/dashboard.ts](../shared/src/dashboard.ts)):

```json
{
  "equiposPorEstado": {
    "disponible": 12,
    "reservado": 3,
    "alquilado": 7,
    "en_mantenimiento": 1,
    "fuera_de_servicio": 2
  },
  "vencidos": [
    {
      "id": 40,
      "alquilerId": 9,
      "cliente": "Ana Reyes",
      "codigoInterno": "EXC-001",
      "equipo": "Excavadora CAT 320",
      "obra": "Casa Reyes",
      "fechaFin": "2026-11-28",
      "diasDeAtraso": 10
    }
  ],
  "hoy": { "fecha": "2026-12-08", "entregas": [], "devoluciones": [] },
  "manana": { "fecha": "2026-12-09", "entregas": [], "devoluciones": [] }
}
```

Cada entrega y devolución tiene la forma de un vencido sin `fechaFin` ni
`diasDeAtraso`: `{ id, alquilerId, cliente, codigoInterno, equipo, obra }`, donde
`id` es el de la línea de alquiler.

### Un endpoint en lugar de varios

El dashboard usa **un solo endpoint** y un solo loader, en lugar de varias
peticiones en paralelo con `Promise.all`:

- Los totales por estado ya existían (`GET /api/equipos?estado=`, una petición
  por estado), pero los vencidos con su equipo y sus días de atraso, y el
  trabajo de hoy y mañana, no tenían endpoint. Habría que crear dos o tres
  rutas nuevas solo para esta pantalla.
- Con un endpoint, la API calcula **hoy en Tegucigalpa una sola vez** para todas
  las secciones; con varias peticiones, dos podrían caer a ambos lados de la
  medianoche.
- Es una sola petición desde el móvil, y la ruta protegida carga ya la sesión
  con otra (ADR 0007).

### Dependencias entre módulos

`backend/src/modules/dashboard/` no tiene tablas ni `repository`: combina lo
que exportan otros módulos por su `index.ts`, y ninguno depende de él
([c4.md](arquitectura/c4.md), ADR 0001):

- **alquileres:** `equiposConEstadoMostrado` para los totales, `lineasVencidas`
  (que ahora devuelve también la `obra`) y `entregasPrevistas` y
  `devolucionesPrevistas`, nuevas en `alquileres/agenda.ts`
  ([alquileres.md](alquileres.md)).
- **catálogo:** `obtenerEquipos` para el código y el nombre de cada equipo.
- **clientes:** `obtenerClientes` para el nombre de cada cliente.
- **auth:** `requiereSesion` en la ruta.

No hay migraciones: las consultas usan las tablas e índices que ya existían.

## 4. Vista

Vive en `frontend/src/features/dashboard/` y sustituye la página provisional en
`/dashboard`, dentro del layout protegido. El login y el cambio de contraseña
llevan ahí, y `/` lleva al login, que con una sesión vigente pasa al dashboard.
`/` no muestra el dashboard directamente porque Vercel sirve en `/` el login ya
renderizado (`login.html`, ADR 0014). Los datos llegan con `dashboardLoader`
(ADR 0007).

- **Equipos por estado:** un enlace por estado, con su nombre y su total, a
  `/equipos?estado=…`. El color del borde acompaña al texto, nunca lo sustituye.
  Sin equipos: «Aún no hay equipos registrados.» y «Registrar un equipo».
- **Alquileres vencidos:** una tarjeta por línea con «Alquiler n.º N» (enlace al
  detalle), el cliente, el equipo (`EXC-001 · Excavadora CAT 320`), la obra y
  «10 días de atraso» (o «1 día de atraso»), en el orden de la API. Sin
  vencidos: «No hay alquileres vencidos.».
- **Hoy** y **Mañana:** cada una con su fecha (`<time>`, «8 dic 2026») y las
  subsecciones «Entregas» y «Devoluciones», con las mismas tarjetas. Si una está
  vacía: «No hay entregas previstas para hoy.», «No hay devoluciones previstas
  para mañana.», etc.
- Si la API falla, «No se pudo cargar el dashboard» aparece dentro del layout,
  con «Reintentar».
- Cada sección es una región nombrada por su encabezado (`aria-labelledby`).
- **Móvil:** todo va en una columna, con los totales en dos columnas y las
  tarjetas apiladas; desde 40rem, los totales en tres columnas, y desde 64rem,
  en cinco, con Hoy y Mañana lado a lado. Los enlaces tienen al menos 44px de
  alto.

## 5. Casos de prueba

Automatizados en
[DashboardPage.test.tsx](../frontend/src/features/dashboard/DashboardPage.test.tsx)
y, los de la API, en
[routes.test.ts](../backend/src/modules/dashboard/routes.test.ts),
[agenda.test.ts](../backend/src/modules/alquileres/agenda.test.ts) e
[index.test.ts](../backend/src/modules/alquileres/index.test.ts).

| ID      | Acción o condición                                               | Resultado observable                                                                                                                                       |
| ------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DASH-01 | Abrir `/dashboard`.                                              | Un enlace por estado con su total («Reservado 3» → `/equipos?estado=reservado`); se pide `GET /api/dashboard` una vez.                                     |
| DASH-02 | Abrir el dashboard con dos líneas vencidas.                      | Aparecen en el orden de la API con cliente, equipo, obra y «10 días de atraso» / «1 día de atraso», y enlace al alquiler.                                  |
| DASH-03 | Abrir el dashboard con trabajo para hoy y mañana.                | «Hoy» y «Mañana» con su fecha, sus entregas y devoluciones enlazadas al alquiler, y el aviso en la subsección vacía.                                       |
| DASH-04 | Abrir el dashboard sin equipos ni alquileres.                    | «Aún no hay equipos registrados.» con «Registrar un equipo», «No hay alquileres vencidos.» y un aviso por cada subsección.                                 |
| DASH-05 | Pulsar «Alquiler n.º 9» en los vencidos.                         | Se abre el detalle del alquiler n.º 9.                                                                                                                     |
| DASH-06 | La API responde 500.                                             | «No se pudo cargar el dashboard» dentro del layout, con «Reintentar» hacia `/dashboard`.                                                                   |
| DASH-08 | Recorrer las regiones de Hoy y Mañana con un lector de pantalla. | «Entregas de hoy», «Devoluciones de hoy», «Entregas de mañana» y «Devoluciones de mañana»; los títulos visibles siguen siendo «Entregas» y «Devoluciones». |
| DASH-09 | Abrir el dashboard con una cuenta sin correo.                    | «Sesión iniciada como …» muestra su teléfono en lugar del correo (JOS-73).                                                                                 |

La API se prueba contra PostgreSQL real, con el rol de la API:

- 401 sin sesión.
- **Sin datos:** cada estado en 0, sin vencidos, y hoy y mañana con sus fechas y
  las listas vacías.
- **Totales:** con equipos en cada estado y uno disponible con una reserva
  futura, cada total coincide con el `total` de `GET /api/equipos?estado=`.
- **Vencidos:** con el reloj a las 21:00 del 11 de marzo en Tegucigalpa (ya 12
  en UTC), la línea que termina el 11 aún no está vencida; las otras dos salen
  de la más atrasada (10 días) a la menos (1), con cliente, equipo y obra.
- **Hoy y mañana:** con el mismo reloj, hoy es el 11 y mañana el 12. Cada
  entrega y devolución aparece en su día; las del 13 y las canceladas, no.
- `entregasPrevistas` y `devolucionesPrevistas`: solo las líneas reservadas o
  entregadas en el rango, ordenadas por fecha; las que empezaron o vencieron
  antes, las posteriores, las canceladas y las devueltas no cuentan.

### Revisión visual

| ID      | Comprobación                                                     | Resultado esperado                                                                                                                          |
| ------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| DASH-07 | Revisar el dashboard con datos y vacío, en escritorio y a 320px. | Totales en dos columnas en móvil y en cinco en escritorio, tarjetas legibles sin desplazamiento horizontal, enlaces de 44px y foco visible. |

**Estado de DASH-07:** completado (JOS-64), en Chrome a 1440, 375 y 320 px, con
los datos de demo y como empleado. Sin desplazamiento horizontal. La marca de
atraso quedaba en 1.56:1 porque `.app-layout .app-content p` le ganaba en
especificidad; `.dashboard .dashboard-item .dashboard-atraso` le devuelve su
color. Las subsecciones de Hoy y Mañana repetían las regiones «Entregas» y
«Devoluciones»; ahora cada una lleva el día en su nombre accesible (DASH-08).
