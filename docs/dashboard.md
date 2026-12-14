# Dashboard del personal

**Cards:** JOS-59 y JOS-76 (renovación visual). **Estado:** implementado con
pruebas automatizadas; la revisión visual de JOS-76 (DASH-07) está pendiente.

## 1. Objetivo

El dashboard es la primera pantalla tras iniciar sesión. El personal ve ahí,
sin SMS (ADR 0009), los **alquileres vencidos** y el trabajo del día:

- Un saludo según la hora, con la fecha de hoy.
- El **inventario**: el número de equipos en cada **estado mostrado**
  (disponible, reservado, alquilado, en mantenimiento y fuera de servicio), con
  su porcentaje y una barra de proporción.
- Un aviso con las líneas vencidas, con su cliente, su equipo, su obra y sus
  días de atraso.
- La **agenda**: las **entregas** y **devoluciones** previstas para hoy y
  mañana, en pestañas.
- Los **accesos rápidos** a las tareas frecuentes que permite su rol.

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

La vista sigue la maqueta «Después · Dashboard» (JOS-76), sin su buscador
global ni las horas de la agenda, porque la API no las da. Cada bloque es una
tarjeta (`Card`) y una región nombrada por su encabezado (`aria-labelledby`), en
este orden:

- **Saludo** (`PageHeader`): el `h1` es «Buenos días, José», con el primer
  nombre de la cuenta. Se calcula durante el render con la hora de entrada a la
  vista en Tegucigalpa, no la del navegador: «Buenos días» de 5:00 a 11:59,
  «Buenas tardes» de 12:00 a 18:59 y «Buenas noches» el resto
  (`saludoSegunLaHora` en `saludo.ts`). Debajo, la fecha de hoy que da la API
  (`<time>`, «Martes, 8 de diciembre de 2026»), y a la derecha, «Nueva reserva».
  La cuenta ya no se repite aquí: está en el menú de la cuenta de la barra
  lateral ([layout.md](layout.md)).
- **Alquileres vencidos:** un aviso con fondo de peligro y un icono, que solo
  aparece si hay alguno. Resume «2 equipos sin devolver. El más atrasado lleva
  10 días.» (en singular con uno) y lista cada línea en una fila compacta:
  «Alquiler n.º N» (enlace al detalle), el cliente, el equipo
  (`EXC-001 · Excavadora CAT 320`) y la obra, con la etiqueta «10 días de
  atraso» (o «1 día de atraso»), en el orden de la API.
- **Inventario:** el total de equipos, «Ver todos los equipos» (`/equipos`), una
  barra con la proporción de cada estado y una tarjeta por estado con su icono,
  su nombre, su total y «48 % del inventario», enlazada a `/equipos?estado=…`.
  La barra es decorativa (`aria-hidden`): los mismos datos están en las
  tarjetas, y el color acompaña siempre al texto. Sus anchos van en atributos
  del SVG, sin estilos en línea. Sin equipos: «Aún no hay equipos registrados.»
  y «Registrar un equipo», sin barra ni tarjetas.
- **Agenda:** pestañas «Hoy» y «Mañana», cada una con el número de líneas del
  día (patrón de pestañas de WAI-ARIA: `tablist` «Día de la agenda», `tab` y
  `tabpanel`). Las flechas izquierda y derecha cambian de día de forma circular,
  Inicio y Fin van a la primera y la última, y el foco sigue a la pestaña
  elegida; solo la pestaña activa está en el orden de tabulación. El panel
  muestra la fecha (`<time>`, «8 dic 2026») y las líneas del día en filas
  compactas, primero las entregas y luego las devoluciones, cada una con la
  etiqueta «Entrega» o «Devolución». Sin trabajo: «No hay entregas ni
  devoluciones previstas para hoy.» (o «para mañana.»).
- **Accesos rápidos:** «Nueva reserva» (`/alquileres/nuevo`), «Registrar
  equipo» (`/equipos/nuevo`), «Nuevo cliente» (`/clientes/nuevo`) y «Registrar
  pago» (`/facturas?pago=pendiente`, porque el pago se registra en el detalle de
  cada factura). Son del trabajo diario de todo el personal (la API no las
  restringe). El admin ve además «Crear empleado» (`/personal`), que la API
  rechaza a un empleado.
- Si la API falla, «No se pudo cargar el dashboard» aparece dentro del layout,
  con «Reintentar».
- **Móvil:** todo va en una columna, con los estados en dos columnas y los
  accesos en dos; desde 40rem, los estados en tres columnas, y desde 64rem, en
  cinco, con la agenda y los accesos rápidos lado a lado (2:1). Los enlaces y
  las pestañas tienen al menos 44px de alto.

## 5. Casos de prueba

Automatizados en
[DashboardPage.test.tsx](../frontend/src/features/dashboard/DashboardPage.test.tsx)
y, los de la API, en
[routes.test.ts](../backend/src/modules/dashboard/routes.test.ts),
[agenda.test.ts](../backend/src/modules/alquileres/agenda.test.ts) e
[index.test.ts](../backend/src/modules/alquileres/index.test.ts).

| ID      | Acción o condición                                                     | Resultado observable                                                                                                                                                    |
| ------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DASH-01 | Abrir `/dashboard`.                                                    | «Inventario» con «25 equipos» y un enlace por estado con su total y su porcentaje («Reservado 3 12 % del inventario» → `/equipos?estado=reservado`); una sola petición. |
| DASH-01 | Abrir el dashboard con 1, 1 y 1 equipos en tres estados.               | «3 equipos» y 34, 33, 33, 0 y 0 %: los porcentajes salen de los totales de la API y suman 100.                                                                          |
| DASH-02 | Abrir el dashboard con dos líneas vencidas, o con una.                 | «2 equipos sin devolver. El más atrasado lleva 10 días.» (o «1 equipo… 1 día.») y las líneas en el orden de la API con cliente, equipo, obra, atraso y enlace.          |
| DASH-03 | Abrir el dashboard con trabajo para hoy y mañana, y elegir «Mañana».   | «Hoy 2» seleccionada con su fecha, la entrega y luego la devolución con su etiqueta; al elegir «Mañana 1», un solo panel con su fecha y su entrega.                     |
| DASH-04 | Abrir el dashboard sin equipos ni alquileres.                          | «Aún no hay equipos registrados.» con «Registrar un equipo», sin porcentajes ni aviso de vencidos, y «No hay entregas ni devoluciones previstas…» en cada pestaña.      |
| DASH-05 | Pulsar «Alquiler n.º 9» en los vencidos.                               | Se abre el detalle del alquiler n.º 9.                                                                                                                                  |
| DASH-06 | La API responde 500.                                                   | «No se pudo cargar el dashboard» dentro del layout, con «Reintentar» hacia `/dashboard`.                                                                                |
| DASH-08 | Recorrer las pestañas de la agenda con las flechas, Inicio, Fin y Tab. | La flecha cambia de día y lleva el foco (de forma circular); Inicio y Fin van a Hoy y a Mañana; solo la pestaña activa tiene `tabindex="0"`; Tab entra en el panel.     |
| DASH-10 | Abrir el dashboard con el reloj simulado a distintas horas (UTC).      | 7:30 y 11:59 en Tegucigalpa: «Buenos días, Ana»; 12:00 y 18:59: «Buenas tardes»; 19:00 y 4:59: «Buenas noches»; 5:00: «Buenos días». Fecha «Martes, 8 de diciembre…».   |
| DASH-11 | Abrir el dashboard como empleado y como admin.                         | El empleado ve Nueva reserva, Registrar equipo, Nuevo cliente y Registrar pago con sus destinos; el admin, además, «Crear empleado» hacia `/personal`.                  |

DASH-08 comprobaba antes los nombres de las subsecciones «Entregas de hoy»,
etc., y DASH-09 el teléfono en «Sesión iniciada como …»; JOS-76 quitó las
subsecciones (la agenda es una sola lista por día) y esa línea (la cuenta está
en el menú de la barra lateral). Los porcentajes del inventario se prueban
además en
[inventario.test.ts](../frontend/src/features/dashboard/inventario.test.ts).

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

| ID      | Comprobación                                                     | Resultado esperado                                                                                                                                                              |
| ------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DASH-07 | Revisar el dashboard con datos y vacío, en escritorio y a 320px. | Como la maqueta «Después · Dashboard»: estados en dos columnas en móvil y en cinco en escritorio, filas legibles sin desplazamiento horizontal, enlaces de 44px y foco visible. |

**Estado de DASH-07:** completado en JOS-64 para la vista anterior, en Chrome a
1440, 375 y 320 px. Pendiente de repetir con la vista de JOS-76. Los párrafos
de la vista llevan tres clases (`.dashboard .dashboard-vencidos
.dashboard-vencidos-resumen`) para ganar a `.app-layout .app-content p`, que en
JOS-64 dejaba la marca de atraso en 1.56:1.
