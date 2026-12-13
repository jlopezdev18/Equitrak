# Layout de la aplicación y rutas protegidas

**Card:** JOS-39. **Estado:** implementado con pruebas automatizadas; revisión
visual completada (VIS-02, JOS-64, y VIS-03).

## 1. Objetivo

Todas las vistas del personal exigen sesión, y Personal y Reportes son solo para
el admin (ADR 0006). La protección vive en un solo sitio en cada capa: un
middleware en la API y un loader en el frontend (ADR 0007).

## 2. API: middleware de sesión y rol

El módulo `auth` exporta desde `auth/index.ts`:

- `requiereSesion(db)`: exige una sesión vigente. Sin ella responde 401
  `NO_AUTENTICADO`.
- `requiereRol('admin')`: va después de `requiereSesion` y responde 403
  `ACCESO_DENEGADO` si el rol no alcanza.
- `cuentaActual(res)`: la cuenta de la sesión dentro de una ruta protegida.

Cada módulo protege sus rutas al crearlas:

```ts
const rutas = Router()
rutas.use(requiereSesion(db))
rutas.post('/', requiereRol('admin'), async (req, res) => {
  const cuenta = cuentaActual(res)
  // …
})
```

## 3. Frontend: ruta raíz y layout

- La ruta raíz `raiz` carga la cuenta con `requireAccount` (`GET /api/auth/yo`)
  una sola vez para todas sus vistas. Sin sesión, lleva a `/login`.
- Las vistas leen la cuenta con `useCurrentAccount()`, que usa
  `useRouteLoaderData('raiz')`.
- La cabecera muestra la marca, la navegación «Principal» y el menú de la
  cuenta: un avatar con las iniciales que despliega el nombre, el correo, el
  rol y «Cerrar sesión». Se cierra con Escape, con un clic fuera o al sacar el
  foco.
- Las secciones salen de `features/layout/sections.ts`, que alimenta los
  enlaces y las rutas: Dashboard, Equipos, Clientes, Alquileres, Facturas,
  Mantenimiento y, solo para el admin, Personal y Reportes.
- `RequireAdmin` envuelve las secciones de admin: un empleado que abre su URL ve
  «Acceso denegado» dentro del layout. La API aplica la misma regla.
- Las secciones sin módulo muestran una página provisional que su card sustituye
  en `features/layout/routes.tsx`.
- Por debajo de 64rem, la navegación se pliega tras el botón «Menú», que se
  cierra al elegir una sección o con Escape. El avatar sigue visible a su lado.
- Al elegir otra sección, el contenido cambia al instante, sin transición de
  vista. Mientras dura una transición de vista, el navegador descarta los
  clics: con la animación _fade through_ que hubo antes, cinco clics seguidos
  en el menú, uno cada 120 ms, abrían solo dos secciones y la vista quedaba en
  una anterior a la elegida. Las pestañas de Reportes y Mantenimiento conservan
  su propia transición. La cabecera tiene su propio `view-transition-name` para
  que el contenido de esas pestañas no la tape al animarse con la página
  desplazada.
- Mientras el loader de la sección elegida trae sus datos, su enlace se marca
  como pendiente (clase `pending` de `NavLink`) y el contenido actual queda con
  `aria-busy="true"` y se atenúa pasados 120 ms. Así el clic responde al
  instante aunque la API tarde.
- `html` reserva siempre el hueco de la barra de desplazamiento
  (`scrollbar-gutter: stable`). Sin él, al pasar de una sección larga a una que
  cabe en pantalla, la barra desaparece y la página salta unos 7 px de lado.

## 4. Casos de prueba

Automatizados en
[AppLayout.test.tsx](../frontend/src/features/layout/AppLayout.test.tsx) y, los
del middleware, en
[middleware.test.ts](../backend/src/modules/auth/middleware.test.ts).

| ID     | Acción o condición                                                               | Resultado observable                                                                                                   |
| ------ | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| APP-01 | Abrir `/dashboard` con sesión de empleado.                                       | Cabecera con el avatar «AL» y el menú de la cuenta cerrado; navegación con las seis secciones y Dashboard como actual. |
| APP-02 | Usar cada enlace de la navegación.                                               | Se abre su sección y su enlace queda marcado con `aria-current="page"`.                                                |
| APP-03 | Navegar entre secciones.                                                         | `GET /api/auth/yo` se consulta una sola vez.                                                                           |
| APP-04 | Abrir una sección sin sesión.                                                    | La vista pasa a `/login`.                                                                                              |
| APP-05 | Abrir el layout con sesión de admin.                                             | Aparecen además Personal y Reportes, y se pueden abrir (Reportes lleva al reporte de utilización).                     |
| APP-06 | Un empleado abre `/personal` o `/reportes/utilizacion`.                          | Aviso «Acceso denegado» sin cambiar la URL ni mostrar los enlaces de admin.                                            |
| APP-07 | Pulsar Tab al abrir una vista y activar «Saltar al contenido».                   | El enlace es el primer elemento enfocable y el foco pasa al contenido principal.                                       |
| APP-08 | Abrir y cerrar «Menú», elegir una sección o pulsar Escape.                       | `aria-expanded` refleja el estado; elegir una sección lo cierra y Escape lo cierra y enfoca el botón.                  |
| APP-09 | Elegir Equipos, Alquileres o Dashboard desde otra sección.                       | La sección cambia al instante, sin transición de vista (`document.startViewTransition`).                               |
| APP-10 | Abrir el menú de la cuenta y cerrarlo con el botón, Escape, un clic fuera o Tab. | Muestra el nombre, el correo, el rol y «Cerrar sesión»; cada forma lo cierra y Escape devuelve el foco al avatar.      |
| APP-11 | Elegir otra sección mientras su API aún no responde.                             | El contenido actual tiene `aria-busy="true"` hasta que se abre la sección elegida.                                     |

### Revisión visual

| ID     | Comprobación                                                                        | Resultado esperado                                                                                                                              |
| ------ | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| VIS-02 | Revisar el layout en escritorio y a 320px de ancho.                                 | Paleta y tipografía de las plantillas de login, navegación en una fila en escritorio y plegada en móvil, foco visible y sin desbordamiento.     |
| VIS-03 | Cambiar de sección desde el menú, también rápido y entre secciones largas y cortas. | El enlace elegido y el contenido atenuado muestran la carga; se abre la última sección elegida, sin perder clics, y la página no salta de lado. |

**Estado de VIS-02:** completado (JOS-64), en Chrome a 1440, 375 y 320 px. Sin
desbordamiento; «Saltar al contenido» aparece al recibir el foco y lo lleva al
contenido. La cabecera fija tapaba el foco al retroceder con Shift+Tab
(WCAG 2.4.11): `scroll-padding-block-start` en `html` deja su alto libre, 5rem
en móvil y 8rem desde 64rem, donde la navegación puede ocupar dos filas si no
cabe con el nombre de la cuenta (entre 1024 y unos 1340 px, según el nombre).

**Estado de VIS-03:** completado, con Playwright en Chromium a 1440 px y la
barra de desplazamiento visible. Cinco clics seguidos en el menú, uno cada 60,
120 o 250 ms, abren las cinco secciones y terminan en la última en unos 15 ms.
El contenido y la cabecera quedan en la misma posición en todas las secciones.
