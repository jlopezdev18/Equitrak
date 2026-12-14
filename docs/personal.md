# Personal: aprobar cuentas y gestionar el personal

**Cards:** JOS-40, JOS-41 (contraseña temporal), JOS-73 (crear empleados) y JOS-81 (bloque de
pendientes, tabla y pestañas). **Estado:** implementado con pruebas automatizadas; revisión visual
completada (VIS-05, JOS-64; VIS-18, JOS-81).

## 1. Objetivo

El registro crea una **cuenta pendiente** de admin que no puede iniciar sesión
hasta que otro admin la apruebe. Los empleados no se registran: los crea un
admin, con correo opcional, porque no todos lo tienen y entran con su teléfono
(ADR 0006 y [ADR 0018](adr/0018-ingreso-con-correo-o-telefono.md)). La vista
«Personal», solo para el admin, lista al personal y permite crear empleados,
aprobar o rechazar las cuentas pendientes, desactivar o reactivar a un miembro
y generarle una contraseña temporal cuando la olvida. El rol no se cambia:
admins y empleados son cuentas distintas.

Las sesiones viven en el servidor para que desactivar a alguien tenga efecto
inmediato: basta con borrar sus sesiones. Nada con historial se
borra: el personal rechazado o desactivado queda inactivo (ADR 0012).

## 2. Reglas

- **Estado que ve el admin**, a partir de `estado_cuenta` y `activo` de la tabla
  `personal`, sin columnas nuevas:

  | `estado_cuenta` | `activo` | Estado    | Acciones                        |
  | --------------- | -------- | --------- | ------------------------------- |
  | `pendiente`     | `true`   | Pendiente | Aprobar, Rechazar               |
  | `pendiente`     | `false`  | Rechazada | Aprobar                         |
  | `aprobada`      | `true`   | Activa    | Desactivar, Contraseña temporal |
  | `aprobada`      | `false`  | Inactiva  | Reactivar                       |

- **Crear empleado** (JOS-73) guarda un empleado aprobado y activo, con nombre,
  teléfono, correo opcional y contraseña. La contraseña es definitiva: no hay
  que cambiarla al entrar. Un teléfono ya registrado, aunque se escriba
  distinto, responde 409 `TELEFONO_REGISTRADO`, y un correo repetido, 409
  `CORREO_REGISTRADO`, con el error junto a su campo.
- **Aprobar** deja la cuenta `aprobada` y activa: ya puede iniciar sesión.
  Aprobar una cuenta rechazada la recupera.
- **Rechazar** marca la cuenta como inactiva sin borrarla. El login responde 403
  `CUENTA_INACTIVA`. Deja de aparecer en el filtro de pendientes.
- Solo se aprueban o rechazan cuentas pendientes (409 `CUENTA_NO_PENDIENTE`), y
  solo se desactivan o reactivan cuentas aprobadas (409 `CUENTA_PENDIENTE`).
- **Desactivar** borra todas las sesiones del miembro en la misma transacción:
  su siguiente petición responde 401 y no puede volver a iniciar sesión.
  Reactivar no crea sesiones; el miembro vuelve a iniciar sesión. Un cambio que
  no altera nada no borra sesiones.
- **El rol no se cambia** (JOS-73): `PATCH` con `rol` responde 400 `VALIDACION`
  y no toca la cuenta. Para que un empleado sea admin hay que crearle una cuenta
  de admin.
- **Un admin no puede desactivarse** a sí mismo (409 `CAMBIO_PROPIO`). Así
  siempre queda al menos un admin activo: quien hace el cambio. La vista no
  muestra acciones en la fila de la propia cuenta.
- **Contraseña temporal** («¿Olvidó su contraseña?», ADR 0006): el admin genera
  una contraseña de 12 caracteres con `randomInt` de `node:crypto`, sin 0, O,
  1, I ni l para dictarla sin errores. Se guarda solo su hash, la cuenta queda
  con `debe_cambiar_contrasena` y se borran todas sus sesiones en la misma
  transacción. La contraseña anterior deja de servir. La API la devuelve una
  sola vez, con `Cache-Control: no-store`, y no la registra en logs. Al iniciar
  sesión con ella, el miembro debe cambiarla antes de usar la API
  ([autenticacion.md](autenticacion.md#cambio-de-la-contraseña-temporal)).
- Solo se genera para cuentas aprobadas y activas: una pendiente responde 409
  `CUENTA_PENDIENTE` y una inactiva 409 `CUENTA_INACTIVA`. Un admin no puede
  generársela a sí mismo (409 `CAMBIO_PROPIO`).
- Las reglas de los cuerpos están en
  [shared/src/personal.ts](../shared/src/personal.ts) (`aprobacionSchema` y
  `cambioPersonalSchema`) y en
  [shared/src/autenticacion.ts](../shared/src/autenticacion.ts)
  (`nuevoEmpleadoSchema`, con los nombres y las reglas del registro), y la API
  las valida con `validar()` (ADR 0002).

## 3. API

Todas las rutas exigen sesión (401 `NO_AUTENTICADO`) y rol admin (403
`ACCESO_DENEGADO` para un empleado). Viven en el módulo `auth`
(`backend/src/modules/auth/personal/`), dueño de las tablas `personal` y
`sesiones`, y se montan desde `crearRutasPersonal` de su `index.ts`.

| Método y ruta                                | Cuerpo                                                                         | Respuesta                                                                                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/personal`                          | —                                                                              | 200 con `{ datos, pagina, limite, total }`, ordenada por nombre. `?estado=pendiente&pagina=&limite=` (ADR 0011).                                          |
| `POST /api/personal`                         | `{ name, phone, email, password, passwordConfirm }`, `email` vacío si no tiene | 201 con el empleado. 400 `VALIDACION`, 409 `TELEFONO_REGISTRADO` o 409 `CORREO_REGISTRADO`.                                                               |
| `POST /api/personal/:id/aprobacion`          | `{ decision: 'aprobar' \| 'rechazar' }`                                        | 200 con el miembro. 400 `VALIDACION`, 404 `NO_ENCONTRADO` o 409 `CUENTA_NO_PENDIENTE`.                                                                    |
| `PATCH /api/personal/:id`                    | `{ activo }`, sin otros campos                                                 | 200 con el miembro. 400 `VALIDACION`, 404 `NO_ENCONTRADO`, 409 `CUENTA_PENDIENTE` o 409 `CAMBIO_PROPIO`.                                                  |
| `POST /api/personal/:id/contrasena-temporal` | —                                                                              | 200 con `{ miembro, contrasenaTemporal }` y `Cache-Control: no-store`. 404 `NO_ENCONTRADO` o 409 `CUENTA_PENDIENTE`, `CUENTA_INACTIVA` o `CAMBIO_PROPIO`. |

Cada miembro se devuelve como `{ id, nombreCompleto, correo, telefono, rol,
estadoCuenta, activo }`, nunca con el hash de la contraseña. `correo` es `null`
en un empleado sin correo. `limite` va de 1 a
100 (20 por defecto). Un id que no es un entero positivo responde 404.

## 4. Frontend

- La ruta `/personal` es hija de `RequireAdmin` dentro de la ruta raíz del
  personal. Su loader pide la página con el filtro y la página de la URL, y su
  action envía cada acción a la API según su `intent` (ADR 0007).
- Un empleado que abre `/personal` ve «Acceso denegado»: `RequireAdmin` no
  muestra la ruta hija, así que el 403 de su loader no llega a verse.
- **Cuentas pendientes** (JOS-81): un bloque destacado sobre la lista,
  «N cuentas esperan su aprobación», muestra las cuentas pendientes sin
  rechazar con sus iniciales, su correo («Sin correo» si no tiene) y los
  botones «Rechazar» y «Aprobar» (`CuentasPendientes.tsx`). Es una región con
  ese título. No aparece si no hay ninguna, ni en la pestaña «Pendientes», cuya
  lista ya son ellas. Las filas de la tabla conservan sus propias acciones.
- El bloque sale de la página que ya cargó la vista, sin otra petición: muestra
  las pendientes de esa página. Si la lista tiene más páginas, enlaza a «Ver
  todas las cuentas pendientes» (la pestaña «Pendientes»), porque puede haber
  otras en las demás páginas.
- **Pestañas** «Todos» y «Pendientes» (`PestanasDeFiltro`, compartida): una
  navegación «Filtrar personal» con un enlace por pestaña y `aria-current="page"`
  en la actual. Son los filtros que admite la API; «Activas» e «Inactivas» y el
  conteo de cada pestaña necesitan cambios en la API. La paginación
  (`Paginacion`, compartida) conserva el filtro. Sin miembros, un estado vacío
  lo explica; sin cuentas pendientes, ofrece «Ver todo el personal».
- **Crear empleado** abre un formulario sobre la lista, con el foco en «Nombre y
  apellido» (`NuevoEmpleado.tsx` y `EmpleadoForm.tsx`). Es una tarjeta a todo el
  ancho titulada «Nuevo empleado», con dos grupos: «Datos del empleado» (nombre,
  teléfono y correo) y «Acceso» (la contraseña, con su mínimo de 8 caracteres, y
  su confirmación). En escritorio los campos van en dos columnas. Valida con
  `nuevoEmpleadoSchema`, muestra junto a cada campo los errores locales y los de
  la API, y avisa de un error de conexión en un `role="alert"` del formulario.
  Al guardar, se cierra, un aviso emergente anuncia la cuenta creada
  (ver [layout.md](layout.md)) y la lista se vuelve a cargar. Cancelar devuelve el foco al botón.
- La tabla usa `Tabla` y `CeldaPrincipal` (compartidas) con las columnas
  Miembro, Teléfono, Rol, Estado y Acciones. La cabecera de cada fila lleva las
  iniciales en un círculo, el nombre y debajo el correo, o «Sin correo». El rol
  es una etiqueta sin punto (Admin, Empleado) y el estado lleva un punto de su
  color: Activa en verde, Pendiente en naranja, Inactiva y Rechazada en gris.
  Las cuentas inactivas o rechazadas se leen atenuadas.
- Las acciones están a la vista en cada fila, alineadas a la derecha y con la
  esperada al final: «Contraseña temporal» y «Desactivar», «Reactivar», o
  «Rechazar» y «Aprobar». Rechazar y Desactivar van en rojo porque quitan el
  acceso. Los nombres accesibles incluyen al miembro, como «Aprobar a Carla
  Mejía» o «Contraseña temporal para Beto Rivera» (`BotonDeAccion.tsx`).
- La fila de la propia cuenta lleva la etiqueta «Su cuenta» junto al nombre y no
  ofrece acciones: la columna muestra una raya, que los lectores leen como «Sin
  acciones».
- La tabla tiene un ancho mínimo, como la maqueta: en el teléfono se desliza
  dentro de su región y los botones de una fila no se apilan.
- El resultado de las acciones sobre un miembro se anuncia en una región
  `role="status"` de la vista; un error
  de la API o de conexión, en un `role="alert"`. Si el botón pulsado desaparece
  con la lista nueva, el foco pasa al aviso.
- Rechazar y desactivar no piden confirmación porque se deshacen desde la misma
  fila (Aprobar y Reactivar). «Contraseña temporal» sí la pide dentro de la fila
  («Generar» o «Cancelar»), porque no se deshace; al cancelar, el foco vuelve al
  botón.
- La contraseña generada aparece una sola vez en un panel «Contraseña temporal
  de …» bajo el aviso, con «Copiar contraseña», que recibe el foco, y
  «Ocultar». Solo vive en el resultado de la action: al ocultarla o salir de la
  vista se pierde, y la API no la vuelve a dar.
- Las acciones de cada fila están en `MiembroAcciones.tsx`, y sus peticiones en
  `personal.ts` (`PersonalSubmission`): una acción nueva añade su `intent` y su
  botón ahí. `BotonDeAccion.tsx` es el botón de una acción, compartido con el
  bloque de pendientes. El panel de la contraseña está en `ContrasenaTemporalAviso.tsx`.
- Los estilos están en `features/personal/personal.css`, acotados a
  `.personal-page`.

## 5. Casos de prueba

Automatizados en
[PersonalPage.test.tsx](../frontend/src/features/personal/PersonalPage.test.tsx),
[routes.test.ts](../backend/src/modules/auth/personal/routes.test.ts) y
[personal.test.ts](../shared/src/personal.test.ts).

| ID     | Acción o condición                                                     | Resultado observable                                                                                                |
| ------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| PER-01 | El admin abre `/personal`.                                             | Tabla con miembro (y su correo), teléfono, rol, estado y acciones; Personal marcado en la navegación.               |
| PER-02 | Usar la pestaña «Pendientes».                                          | Se pide `?estado=pendiente`, la pestaña queda marcada y solo aparecen las pendientes.                               |
| PER-03 | No hay cuentas pendientes.                                             | Aviso «No hay cuentas pendientes.» en lugar de la tabla, con «Ver todo el personal».                                |
| PER-04 | Más de una página.                                                     | «Mostrando 1–20 de 45» y «Página 1 de 3»; «Siguiente» pide la página 2 y conserva el filtro.                        |
| PER-05 | Aprobar una cuenta.                                                    | `POST …/aprobacion` con `aprobar`, aviso de cuenta aprobada y la lista se vuelve a cargar.                          |
| PER-06 | Rechazar una cuenta.                                                   | `POST …/aprobacion` con `rechazar`; la fila pasa a «Rechazada» y solo ofrece «Aprobar».                             |
| PER-07 | Ver las filas de un empleado y de otro admin.                          | Ninguna ofrece «Hacer admin» ni «Hacer empleado»; las dos ofrecen «Desactivar».                                     |
| PER-08 | Desactivar y reactivar a un miembro.                                   | `PATCH` con `{ activo: false }` y `{ activo: true }`; la fila pasa a «Inactiva» y vuelve.                           |
| PER-09 | Ver la fila de la propia cuenta.                                       | «Su cuenta», sin botones.                                                                                           |
| PER-10 | La API rechaza la acción o no hay conexión.                            | El mensaje aparece en un `role="alert"` y la fila no cambia.                                                        |
| PER-11 | Aprobar desde el filtro de pendientes, que deja la lista vacía.        | El aviso recibe el foco.                                                                                            |
| PER-12 | La API no devuelve la lista.                                           | «No se pudo cargar el personal» dentro del layout.                                                                  |
| PER-13 | Un empleado abre `/personal` y la API le responde 403.                 | «Acceso denegado», sin tabla.                                                                                       |
| PER-14 | Pulsar «Contraseña temporal» y después «Cancelar».                     | Se pide confirmación con el foco en «Generar»; al cancelar no se envía nada y el foco vuelve.                       |
| PER-15 | Confirmar «Generar».                                                   | `POST …/contrasena-temporal`, aviso de sesiones cerradas y panel con la contraseña; «Ocultar» la quita y no vuelve. |
| PER-16 | Pulsar «Copiar contraseña».                                            | La contraseña queda en el portapapeles y se anuncia «Contraseña copiada.».                                          |
| PER-17 | Ver filas pendientes, rechazadas e inactivas.                          | Solo las cuentas aprobadas y activas ofrecen «Contraseña temporal».                                                 |
| PER-18 | La API rechaza la contraseña temporal.                                 | El mensaje aparece en un `role="alert"` y no se muestra ninguna contraseña.                                         |
| PER-19 | Pulsar «Crear empleado» y después «Cancelar».                          | El formulario con sus cinco campos y el foco en el nombre; al cancelar se cierra y el foco vuelve al botón.         |
| PER-20 | Crear un empleado sin correo.                                          | `POST /api/personal` con los valores, aviso de la cuenta creada, formulario cerrado y la lista con el empleado.     |
| PER-21 | Enviar el formulario vacío y con un correo inválido.                   | Cada error junto a su campo y el foco en el primero; no se envía nada.                                              |
| PER-22 | La API responde que el teléfono ya está registrado.                    | El error junto a «Teléfono», que queda inválido; el formulario conserva lo escrito.                                 |
| PER-23 | Crear un empleado sin conexión.                                        | El aviso en un `role="alert"` dentro del formulario, que conserva lo escrito.                                       |
| PER-24 | Ver la fila de un miembro sin correo.                                  | «Sin correo» bajo su nombre.                                                                                        |
| PER-25 | Abrir «Todos» con dos pendientes, una rechazada y otras cuentas.       | Región «2 cuentas esperan su aprobación» con las dos pendientes, su correo o «Sin correo», «Rechazar» y «Aprobar».  |
| PER-26 | Abrir «Todos» con una sola pendiente.                                  | El bloque se titula «1 cuenta espera su aprobación».                                                                |
| PER-27 | Sin pendientes, o en la pestaña «Pendientes».                          | No aparece el bloque; sí la tabla.                                                                                  |
| PER-28 | Aprobar desde el bloque.                                               | `POST …/aprobacion` con `aprobar`, aviso, el bloque desaparece al recargar y el foco pasa al aviso.                 |
| PER-29 | El bloque con una lista de más de una página.                          | Enlace «Ver todas las cuentas pendientes» a `/personal?estado=pendiente`.                                           |
| PER-30 | El bloque con una lista de una sola página.                            | Sin ese enlace.                                                                                                     |
| PER-31 | Ver las cabeceras de fila.                                             | «Beto Rivera beto@gmail.com», «Luis Paz Sin correo» y «Ana López Su cuenta ana@gmail.com», esta «Sin acciones».     |
| PER-32 | Ver las acciones de filas activas, pendientes, inactivas y rechazadas. | A la vista y en orden: «Contraseña temporal» y «Desactivar», «Rechazar» y «Aprobar», «Reactivar», y «Aprobar».      |
| PER-33 | Abrir el formulario de «Crear empleado».                               | Grupo «Datos del empleado» con nombre, teléfono y correo; grupo «Acceso» con la contraseña y «Mínimo 8 caracteres». |

La API se prueba contra PostgreSQL real, incluidos los criterios de aceptación
de la card:

- Una cuenta aprobada inicia sesión; una rechazada recibe 403 `CUENTA_INACTIVA`.
- Un miembro desactivado recibe 401 en su siguiente petición y no puede volver a
  iniciar sesión; las sesiones del admin no se tocan.
- Un `PATCH` con `rol`, para un empleado o un admin, responde 400 sin cambiar el
  rol ni cerrar sus sesiones.
- Un admin recibe 409 `CAMBIO_PROPIO` al desactivarse, sin cambios ni sesiones
  borradas.
- Un empleado recibe 403 en `GET`, `POST`, `POST …/aprobacion` y `PATCH`, sin
  cambios.
- Crear un empleado guarda la cuenta aprobada y activa, con la contraseña
  cifrada y definitiva, y `correo` nulo si se deja vacío. Un teléfono repetido
  escrito de otra forma responde 409 `TELEFONO_REGISTRADO`; un correo repetido,
  409 `CORREO_REGISTRADO`.
- Filtro de pendientes (sin las rechazadas), paginación, consultas inválidas
  (400), ids inexistentes o mal formados (404) y cuerpos inválidos (400).
- Generar una contraseña temporal guarda solo su hash, marca la cuenta, borra
  las sesiones del miembro y no las del admin. La anterior deja de servir y la
  temporal inicia sesión con `debeCambiarContrasena: true`. Cada vez se genera
  una distinta. Responde 409 con cuentas pendientes, inactivas o la propia, sin
  cambiarlas, y 403 a un empleado.

### Revisión visual

| ID     | Comprobación                                         | Resultado esperado                                                                                                                                                                                                                    |
| ------ | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VIS-05 | Revisar la vista como admin en escritorio y a 320px. | Tabla legible con desplazamiento horizontal si hace falta, etiquetas de estado distinguibles, foco visible y avisos claros. La confirmación de «Contraseña temporal» cabe en la fila y la contraseña del panel se lee sin ambigüedad. |

| VIS-18 | Revisar el bloque de pendientes, la tabla y las pestañas (JOS-81) a 1440, 1280, 375 y 320 px. | El bloque se ve sobre las pestañas, con cada pendiente en una tarjeta y sus dos botones a lo ancho en el teléfono. La tabla no parte los correos ni apila los botones; en el teléfono se desliza en su región sin desbordar la página. La pestaña actual, los botones y el enlace muestran el foco. |

**Estado de VIS-05:** completado (JOS-64), en Chrome a 1440, 375 y 320 px. Se
corrigieron dos fallos de la tabla: las celdas con `overflow-wrap: anywhere`
partían palabras («Empl eado») incluso a 1440 px, y los textos ocultos de los
botones, con posición absoluta, ensanchaban la página a 501 px en móvil. Ahora
las celdas usan `break-word` y la tabla, `position: relative`, así que se
desplaza dentro de su región sin mover la página.

**Estado de VIS-18:** completado (JOS-81), con Playwright y la API simulada en
Chromium a 1440, 1280, 375 y 320 px, incluida la confirmación de «Contraseña
temporal». Se corrigió que, con la tabla estrecha, los correos se partían
(«ejemplo.h n») y los botones de una fila se apilaban. La tabla usa ahora un ancho
mínimo y `break-word` en la cabecera de fila. Las pestañas de Personal no animan
el indicador: durante la transición de vista su instantánea tapaba el texto de la
pestaña actual.
