# Layout de la aplicación y rutas protegidas

**Cards:** JOS-39, JOS-75 (barra lateral y migas de pan), JOS-78 (detalles y
formularios) y JOS-83 (avisos emergentes). **Estado:**
implementado con pruebas automatizadas; revisión visual completada (VIS-02,
JOS-64, VIS-03 y VIS-04).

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
- Desde 64rem, una barra lateral fija a la izquierda muestra la marca, la
  navegación «Principal» y, al pie, el menú de la cuenta. La navegación agrupa
  las secciones en «Operación» (Dashboard, Equipos, Clientes, Alquileres,
  Facturas y Mantenimiento) y «Administración» (Personal y Reportes, solo para
  el admin). Cada enlace lleva el icono de su sección, y la actual tiene
  `aria-current="page"`. Un empleado no ve el grupo «Administración».
- El menú de la cuenta muestra el avatar con las iniciales, el nombre y el rol,
  y despliega hacia arriba el nombre, el correo, el rol y «Cerrar sesión». Se
  cierra con Escape, con un clic fuera o al sacar el foco.
- Las secciones salen de `features/layout/sections.ts`, que alimenta los
  enlaces y las rutas y da a cada sección su grupo, su icono (de
  `lucide-react`) y si es solo para el admin.
- `RequireAdmin` envuelve las secciones de admin: un empleado que abre su URL ve
  «Acceso denegado» dentro del layout. La API aplica la misma regla.
- Las secciones sin módulo muestran una página provisional que su card sustituye
  en `features/layout/routes.tsx`.
- Por debajo de 64rem, la barra se reduce a una franja superior con la marca y
  el botón «Menú», que abre la navegación y el menú de la cuenta como panel
  lateral sobre el contenido oscurecido. El panel se cierra con el mismo botón,
  al elegir una sección, con Escape (que devuelve el foco al botón), con un
  clic fuera o al sacar el foco del panel, para que el foco no quede en el
  contenido tapado.
- Al elegir otra sección, el contenido cambia al instante, sin transición de
  vista. Mientras dura una transición de vista, el navegador descarta los
  clics: con la animación _fade through_ que hubo antes, cinco clics seguidos
  en el menú, uno cada 120 ms, abrían solo dos secciones y la vista quedaba en
  una anterior a la elegida. Las pestañas de Reportes y Mantenimiento conservan
  su propia transición. La barra lateral (la franja en móvil) tiene su propio
  `view-transition-name` para que el contenido de esas pestañas no la tape al
  animarse con la página desplazada.
- Mientras el loader de la sección elegida trae sus datos, su enlace se marca
  como pendiente (clase `pending` de `NavLink`), una barra de carga fina
  (`role="progressbar"`, «Cargando la sección») recorre el borde superior y el
  contenido actual queda con `aria-busy="true"`. La barra y la atenuación del
  contenido aparecen pasados 120 ms, para no parpadear si la API responde
  enseguida. Con `prefers-reduced-motion`, la barra se muestra quieta.
- Los avisos emergentes (JOS-83) confirman las acciones que salen bien: crear
  una reserva, registrar una entrega, una devolución o un pago, anular una
  factura, abrir o cerrar una orden de mantenimiento y crear un empleado.
  - La action llama a `avisar({ mensaje, enlace })` de
    `features/layout/avisos.ts` al recibir la respuesta de la API, también la
    que navega después: el aviso no depende de un efecto ni de la vista que lo
    pidió. `Avisos.tsx` los lee con `useSyncExternalStore`.
  - Están en una región `role="status"` con `aria-live="polite"` («Avisos»),
    siempre en la página y vacía hasta que llega uno, así que el lector de
    pantalla lo anuncia sin mover el foco. Las vistas ya no repiten el mensaje
    en una región `status` propia; los errores siguen en su `alert` junto al
    formulario.
  - Cada aviso muestra el mensaje, el enlace «Ver» si lo tiene (su nombre
    accesible lo completa, como «Ver la factura EQ-000001») y «Cerrar el
    aviso». Se cierra solo a los 8 s, salvo mientras el puntero o el foco están
    en él; al salir vuelve a contar. Hay como mucho tres: el más antiguo sale.
    Cerrarlo con su botón, o seguir «Ver», lleva el foco al contenido.
  - Van al pie: a todo el ancho en móvil y en una columna de 28rem a la derecha
    desde 40rem. Con la `ActionBar` en pantalla suben por encima de ella para no
    taparla. Con `prefers-reduced-motion` aparecen sin desplazarse, y no se
    imprimen.
  - `test/setup.ts` vacía los avisos después de cada prueba, y
    `esperarAviso(mensaje)` (`frontend/src/test/avisos.ts`) espera el aviso y
    comprueba que la vista no repite el mensaje.
- Las vistas de detalle de equipos, clientes, alquileres, facturas y
  mantenimiento usan `PageHeader` con migas de pan («Equipos › Mezcladora…») en
  lugar del enlace «Volver». En móvil queda solo el nivel anterior («‹
  Equipos»). Al imprimir, `PageHeader` oculta las migas y sus acciones. Los
  formularios de equipo, cliente, reserva y apertura de orden también las
  llevan.
- Las listas (Equipos, Clientes, Alquileres, Facturas, Mantenimiento y
  Personal) comparten los componentes de `frontend/src/components/ui/` (JOS-77):
  - `Tabla` (`etiqueta`, `titulo` y el `thead`/`tbody` como hijos): una región
    enfocable con su propio desplazamiento horizontal, así la página no se
    desborda en móvil. Desde 48rem limita su alto para que la cabecera quede
    fija. La fila se resalta al pasar el puntero y los badges llevan un punto de
    su color. `CeldaPrincipal` (`marca`, `codigo` y el enlace como hijo) es la
    cabecera de la fila con las iniciales (`iniciales(nombre)`) o un icono, el
    nombre y el código debajo. Las clases `ui-table-number` (importes a la
    derecha) y `ui-table-nowrap` sirven para las demás celdas.
  - `BarraDeFiltros` (`activos` y las props del formulario; los campos como
    hijos): el formulario `role="search"` con los campos en una fila que se
    ajusta y, debajo, los filtros aplicados como chips (`FiltrosActivos`). Cada
    filtro es `{ param, etiqueta }`, como `{ param: 'estado', etiqueta: 'Estado:
Disponible' }`. Cada chip es un enlace «Quitar filtro Estado: Disponible» a
    la misma URL sin ese parámetro ni `pagina`; «Limpiar filtros» quita todos y
    conserva los demás parámetros, como una pestaña.
  - `Paginacion` (`pagina`, `limite`, `total`): «Mostrando 21–40 de 45»,
    «Anterior», los números de página con huecos («1 2 3 … 7»), la actual con
    `aria-current="page"`, y «Siguiente». Los enlaces conservan los parámetros
    de la URL y la primera página no lleva `pagina`. En móvil quedan las
    flechas y «Página 2 de 3». No aparece si todo cabe en una página.
  - `ListaDeTarjetas` y `TarjetaDeLista` (`to`, `titulo`, `marca`, `detalle`,
    `estado`, `monto`): la lista como tarjetas para el teléfono. Toda la tarjeta
    abre el detalle, pero el enlace es el título, así su nombre accesible es el
    mismo que en la tabla. `usePantallaEstrecha()` dice si la pantalla mide
    menos de 40rem (con `matchMedia`) para elegir entre tarjetas y tabla; hoy
    lo usan Equipos y Facturas.
  - `EmptyState` muestra la lista vacía con un icono, un texto y la acción que
    la llena (o «Ver todos…» si hay filtros). La región `status` sigue
    anunciando el recuento o el aviso, oculta a la vista.
  - Las pruebas simulan el teléfono con `simularAnchoDePantalla(375)` o
    `simularTelefono()` (`frontend/src/test/pantalla.ts`).
- Piezas compartidas de las vistas de detalle y los formularios (JOS-78), en
  `frontend/src/components/ui/`:
  - `SummaryHeader` y `SummaryFact`: cabecera de resumen con el nombre (`h1`),
    el estado, un subtítulo, las acciones y de 3 a 4 datos clave. El estado y
    los datos son una ficha `dl`; el término «Estado» solo lo leen los lectores
    de pantalla.
  - `Timeline` y `TimelineItem`: línea de tiempo en un `ol`, con un punto del
    tono del estado, los detalles, la fecha (`<time>`) y el autor.
  - `CompactList` y `CompactListItem`: lista compacta de registros
    relacionados, con un enlace, sus detalles y, a la derecha, su estado.
  - `FormSection` y `FormSectionFull`: sección numerada de un formulario, un
    `fieldset` con su `legend` (el número es decorativo). Dos columnas desde
    48rem y una en móvil; `FormSectionFull` ocupa el ancho.
  - `AmountInput`: campo de importe con el prefijo «L» decorativo; la etiqueta
    nombra la moneda.
  - `ActionBar`: barra de acciones `sticky` al pie del formulario, en una sola
    fila. Con ella en pantalla, `scroll-padding-block-end` deja libre su alto
    para que no tape el campo enfocado (WCAG 2.4.11), y al llegar al final queda
    debajo del último campo.
- La impresión oculta la barra lateral, la franja, el panel, la barra de carga
  y los avisos: queda solo el contenido.
- `html` reserva siempre el hueco de la barra de desplazamiento
  (`scrollbar-gutter: stable`). Sin él, al pasar de una sección larga a una que
  cabe en pantalla, la barra desaparece y la página salta unos 7 px de lado.
- `scroll-padding-block-start` deja libre el alto de la franja fija en móvil
  (unos 5,5rem) para que no tape el foco al retroceder con Shift+Tab
  (WCAG 2.4.11). Desde 64rem no hay franja fija y basta 1rem.

## 4. Casos de prueba

Automatizados en
[AppLayout.test.tsx](../frontend/src/features/layout/AppLayout.test.tsx) y, los
del middleware, en
[middleware.test.ts](../backend/src/modules/auth/middleware.test.ts).

| ID     | Acción o condición                                                                                                              | Resultado observable                                                                                                   |
| ------ | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| APP-01 | Abrir `/dashboard` con sesión de empleado.                                                                                      | Cabecera con el avatar «AL» y el menú de la cuenta cerrado; navegación con las seis secciones y Dashboard como actual. |
| APP-02 | Usar cada enlace de la navegación.                                                                                              | Se abre su sección y su enlace queda marcado con `aria-current="page"`.                                                |
| APP-03 | Navegar entre secciones.                                                                                                        | `GET /api/auth/yo` se consulta una sola vez.                                                                           |
| APP-04 | Abrir una sección sin sesión.                                                                                                   | La vista pasa a `/login`.                                                                                              |
| APP-05 | Abrir el layout con sesión de admin.                                                                                            | Aparecen además Personal y Reportes, y se pueden abrir (Reportes lleva al reporte de utilización).                     |
| APP-06 | Un empleado abre `/personal` o `/reportes/utilizacion`.                                                                         | Aviso «Acceso denegado» sin cambiar la URL ni mostrar los enlaces de admin.                                            |
| APP-07 | Pulsar Tab al abrir una vista y activar «Saltar al contenido».                                                                  | El enlace es el primer elemento enfocable y el foco pasa al contenido principal.                                       |
| APP-08 | Abrir y cerrar «Menú» con el ratón o el teclado, elegir una sección, pulsar Escape, hacer clic fuera o sacar el foco del panel. | `aria-expanded` refleja el estado; cada forma lo cierra y Escape además enfoca el botón.                               |
| APP-09 | Elegir Equipos, Alquileres o Dashboard desde otra sección.                                                                      | La sección cambia al instante, sin transición de vista (`document.startViewTransition`).                               |
| APP-10 | Abrir el menú de la cuenta y cerrarlo con el botón, Escape, un clic fuera o Tab.                                                | Muestra el nombre, el correo, el rol y «Cerrar sesión»; cada forma lo cierra y Escape devuelve el foco al avatar.      |
| APP-11 | Elegir otra sección mientras su API aún no responde.                                                                            | El contenido actual tiene `aria-busy="true"` hasta que se abre la sección elegida.                                     |
| APP-12 | Abrir el layout como admin y como empleado.                                                                                     | El admin ve los grupos «Operación» y «Administración»; el empleado, solo «Operación».                                  |
| APP-13 | Elegir otra sección mientras su API aún no responde.                                                                            | Aparece la barra de carga «Cargando la sección» y desaparece al abrirse la sección.                                    |
| APP-14 | Abrir el detalle de un equipo, cliente, alquiler, factura u orden.                                                              | Migas de pan con el enlace a la lista de su sección y la página actual con `aria-current="page"`, sin enlace «Volver». |
| APP-15 | Recibir un aviso y cambiar de sección; después, cerrarlo con su botón.                                                          | El aviso sigue a la vista en la sección nueva; al cerrarlo, la región queda vacía y el foco pasa al contenido.         |

Los avisos emergentes se prueban en
[Avisos.test.tsx](../frontend/src/features/layout/Avisos.test.tsx), y cada
acción, en la prueba de su vista:

| ID     | Acción o condición                                                  | Resultado observable                                                                   |
| ------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| AVI-01 | Crear una reserva.                                                  | Aviso «Reserva creada: alquiler n.º 12 de Constructora Lempira.» y se abre el detalle. |
| ENT-04 | Registrar una entrega.                                              | Aviso «Entrega registrada: …» ([alquileres.md](alquileres.md)).                        |
| DEV-07 | Registrar una devolución.                                           | Aviso «Devolución registrada: …»; con la última línea, «Ver» abre la factura (DEV-10). |
| FAC-18 | Registrar un pago.                                                  | Aviso «Pago registrado: …» ([facturacion.md](facturacion.md)).                         |
| ANU-05 | Anular una factura.                                                 | Aviso «Factura EQ-000123 anulada.».                                                    |
| AVI-02 | Abrir una orden de mantenimiento.                                   | Aviso «Orden n.º 3 abierta: …» y se abre su detalle.                                   |
| MAN-13 | Cerrar una orden de mantenimiento.                                  | Aviso «Orden cerrada: …» con «Ver el equipo …» ([mantenimiento.md](mantenimiento.md)). |
| PER-20 | Crear un empleado.                                                  | Aviso «Se creó la cuenta de …» ([personal.md](personal.md)).                           |
| AVI-03 | Llega un aviso con el foco en un botón.                             | Se anuncia en la región «Avisos» (`aria-live="polite"`) y el foco sigue en el botón.   |
| AVI-04 | Llega un aviso con enlace.                                          | «Ver la factura EQ-000001» lleva a `/facturas/5`.                                      |
| AVI-05 | Pulsar «Cerrar el aviso».                                           | El aviso desaparece y el foco pasa al contenido.                                       |
| AVI-06 | Esperar 8 s.                                                        | El aviso se cierra solo.                                                               |
| AVI-07 | Poner el foco o el puntero en el aviso y esperar; después, sacarlo. | No se cierra mientras está; al salir, se cierra a los 8 s.                             |
| AVI-08 | Llegan cuatro avisos seguidos.                                      | Quedan los tres más recientes.                                                         |

### Revisión visual

| ID     | Comprobación                                                                        | Resultado esperado                                                                                                                                         |
| ------ | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VIS-02 | Revisar el layout en escritorio y a 320px de ancho.                                 | Paleta y tipografía de las plantillas de login, navegación en una fila en escritorio y plegada en móvil, foco visible y sin desbordamiento.                |
| VIS-03 | Cambiar de sección desde el menú, también rápido y entre secciones largas y cortas. | El enlace elegido y el contenido atenuado muestran la carga; se abre la última sección elegida, sin perder clics, y la página no salta de lado.            |
| VIS-04 | Revisar la barra lateral a 1440 px y el panel del menú a 375 y 320 px.              | Grupos con iconos y la cuenta al pie; el panel cubre el contenido oscurecido sin desbordarse; las migas de pan se ven en los detalles.                     |
| VIS-15 | Revisar las listas con filtros, vacías y con varias páginas a 1440 y 375 px.        | Barra de filtros en una fila con chips, cabecera fija, paginación numerada, estados vacíos; a 375 px, tarjetas en Equipos y Facturas y sin desbordamiento. |

**Estado de VIS-02:** completado (JOS-64), en Chrome a 1440, 375 y 320 px. Sin
desbordamiento; «Saltar al contenido» aparece al recibir el foco y lo lleva al
contenido. La cabecera fija tapaba el foco al retroceder con Shift+Tab
(WCAG 2.4.11): `scroll-padding-block-start` en `html` deja su alto libre, 5rem
en móvil y 8rem desde 64rem, donde la navegación puede ocupar dos filas si no
cabe con el nombre de la cuenta (entre 1024 y unos 1340 px, según el nombre). Con la barra lateral
(JOS-75) esos márgenes cambiaron: ver la sección 3.

**Estado de VIS-03:** completado, con Playwright en Chromium a 1440 px y la
barra de desplazamiento visible. Cinco clics seguidos en el menú, uno cada 60,
120 o 250 ms, abren las cinco secciones y terminan en la última en unos 15 ms.
El contenido y la cabecera quedan en la misma posición en todas las secciones.

**Estado de VIS-04:** completado (JOS-75), con Playwright en Chromium y la API
simulada, sobre el detalle de un equipo. A 1440 px, la barra lateral muestra los
dos grupos con sus iconos, la sección actual resaltada y la cuenta al pie, cuya
tarjeta se abre hacia arriba sin salirse de la barra. A 375 y 320 px, el panel
ocupa hasta el 85 % del ancho bajo la franja, con el contenido oscurecido
detrás, y las migas de pan quedan en «‹ Equipos».

**Estado de VIS-15:** completado (JOS-77), con Playwright en Chromium y la API
simulada, sobre las seis listas. A 1440 y 375 px ninguna desborda la página. A
1440 px, la cabecera de la tabla de equipos queda fija al desplazarla y los
chips y la paginación se ven en una fila. A 375 px, Equipos y Facturas muestran
tarjetas con el estado y el monto sin deslizar, el foco rodea la tarjeta entera
y las demás tablas se desplazan dentro de su región.
