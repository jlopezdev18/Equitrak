# Personal: aprobar cuentas y gestionar el personal

**Cards:** JOS-40 y JOS-41 (contraseña temporal). **Estado:** implementado con
pruebas automatizadas; revisión visual completada (VIS-05, JOS-64).

## 1. Objetivo

El registro crea una **cuenta pendiente** de empleado que no puede iniciar
sesión hasta que un admin la apruebe (ADR 0006). La vista «Personal», solo para
el admin, lista al personal y permite aprobar o rechazar las cuentas pendientes,
cambiar el rol entre empleado y admin, desactivar o reactivar a un miembro y
generarle una contraseña temporal cuando la olvida.

Las sesiones viven en el servidor para que desactivar a alguien o cambiarle el
rol tenga efecto inmediato: basta con borrar sus sesiones. Nada con historial se
borra: el personal rechazado o desactivado queda inactivo (ADR 0012).

## 2. Reglas

- **Estado que ve el admin**, a partir de `estado_cuenta` y `activo` de la tabla
  `personal`, sin columnas nuevas:

  | `estado_cuenta` | `activo` | Estado    | Acciones                                              |
  | --------------- | -------- | --------- | ----------------------------------------------------- |
  | `pendiente`     | `true`   | Pendiente | Aprobar, Rechazar                                     |
  | `pendiente`     | `false`  | Rechazada | Aprobar                                               |
  | `aprobada`      | `true`   | Activa    | Hacer admin/empleado, Desactivar, Contraseña temporal |
  | `aprobada`      | `false`  | Inactiva  | Hacer admin/empleado, Reactivar                       |

- **Aprobar** deja la cuenta `aprobada` y activa: ya puede iniciar sesión.
  Aprobar una cuenta rechazada la recupera.
- **Rechazar** marca la cuenta como inactiva sin borrarla. El login responde 403
  `CUENTA_INACTIVA`. Deja de aparecer en el filtro de pendientes.
- Solo se aprueban o rechazan cuentas pendientes (409 `CUENTA_NO_PENDIENTE`), y
  el rol y el estado solo se cambian en cuentas aprobadas (409
  `CUENTA_PENDIENTE`).
- **Desactivar** o **cambiar el rol** borra todas las sesiones del miembro en la
  misma transacción: su siguiente petición responde 401 y, si se desactivó, no
  puede volver a iniciar sesión. Reactivar no crea sesiones; el miembro vuelve a
  iniciar sesión. Un cambio que no altera nada no borra sesiones.
- **Un admin no puede desactivarse ni quitarse el rol de admin** a sí mismo (409
  `CAMBIO_PROPIO`). Así siempre queda al menos un admin activo: quien hace el
  cambio. La vista no muestra acciones en la fila de la propia cuenta.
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
  `cambioPersonalSchema`), y la API las valida con `validar()` (ADR 0002).

## 3. API

Todas las rutas exigen sesión (401 `NO_AUTENTICADO`) y rol admin (403
`ACCESO_DENEGADO` para un empleado). Viven en el módulo `auth`
(`backend/src/modules/auth/personal/`), dueño de las tablas `personal` y
`sesiones`, y se montan desde `crearRutasPersonal` de su `index.ts`.

| Método y ruta                                | Cuerpo                                  | Respuesta                                                                                                                                                 |
| -------------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/personal`                          | —                                       | 200 con `{ datos, pagina, limite, total }`, ordenada por nombre. `?estado=pendiente&pagina=&limite=` (ADR 0011).                                          |
| `POST /api/personal/:id/aprobacion`          | `{ decision: 'aprobar' \| 'rechazar' }` | 200 con el miembro. 400 `VALIDACION`, 404 `NO_ENCONTRADO` o 409 `CUENTA_NO_PENDIENTE`.                                                                    |
| `PATCH /api/personal/:id`                    | `{ rol?, activo? }`, al menos uno       | 200 con el miembro. 400 `VALIDACION`, 404 `NO_ENCONTRADO`, 409 `CUENTA_PENDIENTE` o 409 `CAMBIO_PROPIO`.                                                  |
| `POST /api/personal/:id/contrasena-temporal` | —                                       | 200 con `{ miembro, contrasenaTemporal }` y `Cache-Control: no-store`. 404 `NO_ENCONTRADO` o 409 `CUENTA_PENDIENTE`, `CUENTA_INACTIVA` o `CAMBIO_PROPIO`. |

Cada miembro se devuelve como `{ id, nombreCompleto, correo, telefono, rol,
estadoCuenta, activo }`, nunca con el hash de la contraseña. `limite` va de 1 a
100 (20 por defecto). Un id que no es un entero positivo responde 404.

## 4. Frontend

- La ruta `/personal` es hija de `RequireAdmin` dentro de la ruta raíz del
  personal. Su loader pide la página con el filtro y la página de la URL, y su
  action envía cada acción a la API según su `intent` (ADR 0007).
- Un empleado que abre `/personal` ve «Acceso denegado»: `RequireAdmin` no
  muestra la ruta hija, así que el 403 de su loader no llega a verse.
- El filtro «Todo el personal» / «Cuentas pendientes» son enlaces con
  `aria-current="page"` en el activo. La paginación conserva el filtro.
- Cada fila muestra nombre, correo, teléfono, rol y estado, y sus acciones. Los
  nombres accesibles incluyen al miembro, como «Aprobar a Carla Mejía». La fila
  de la propia cuenta muestra «Su cuenta» sin acciones.
- El resultado de cada acción se anuncia en una región `role="status"`; un error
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
  botón ahí. El panel de la contraseña está en `ContrasenaTemporalAviso.tsx`.
- Los estilos están en `features/personal/personal.css`, acotados a
  `.personal-page`.

## 5. Casos de prueba

Automatizados en
[PersonalPage.test.tsx](../frontend/src/features/personal/PersonalPage.test.tsx),
[routes.test.ts](../backend/src/modules/auth/personal/routes.test.ts) y
[personal.test.ts](../shared/src/personal.test.ts).

| ID     | Acción o condición                                              | Resultado observable                                                                                                |
| ------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| PER-01 | El admin abre `/personal`.                                      | Tabla con nombre, correo, teléfono, rol, estado y acciones; Personal marcado en la navegación.                      |
| PER-02 | Usar el filtro «Cuentas pendientes».                            | Se pide `?estado=pendiente`, el filtro queda marcado y solo aparecen las pendientes.                                |
| PER-03 | No hay cuentas pendientes.                                      | Aviso «No hay cuentas pendientes.» en lugar de la tabla.                                                            |
| PER-04 | Más de una página.                                              | «Página 1 de 3»; «Siguiente» pide la página 2 y conserva el filtro.                                                 |
| PER-05 | Aprobar una cuenta.                                             | `POST …/aprobacion` con `aprobar`, aviso de cuenta aprobada y la lista se vuelve a cargar.                          |
| PER-06 | Rechazar una cuenta.                                            | `POST …/aprobacion` con `rechazar`; la fila pasa a «Rechazada» y solo ofrece «Aprobar».                             |
| PER-07 | Hacer admin a un empleado.                                      | `PATCH` con `{ rol: 'admin' }` y aviso de que se cerraron sus sesiones.                                             |
| PER-08 | Desactivar y reactivar a un miembro.                            | `PATCH` con `{ activo: false }` y `{ activo: true }`; la fila pasa a «Inactiva» y vuelve.                           |
| PER-09 | Ver la fila de la propia cuenta.                                | «Su cuenta», sin botones.                                                                                           |
| PER-10 | La API rechaza la acción o no hay conexión.                     | El mensaje aparece en un `role="alert"` y la fila no cambia.                                                        |
| PER-11 | Aprobar desde el filtro de pendientes, que deja la lista vacía. | El aviso recibe el foco.                                                                                            |
| PER-12 | La API no devuelve la lista.                                    | «No se pudo cargar el personal» dentro del layout.                                                                  |
| PER-13 | Un empleado abre `/personal` y la API le responde 403.          | «Acceso denegado», sin tabla.                                                                                       |
| PER-14 | Pulsar «Contraseña temporal» y después «Cancelar».              | Se pide confirmación con el foco en «Generar»; al cancelar no se envía nada y el foco vuelve.                       |
| PER-15 | Confirmar «Generar».                                            | `POST …/contrasena-temporal`, aviso de sesiones cerradas y panel con la contraseña; «Ocultar» la quita y no vuelve. |
| PER-16 | Pulsar «Copiar contraseña».                                     | La contraseña queda en el portapapeles y se anuncia «Contraseña copiada.».                                          |
| PER-17 | Ver filas pendientes, rechazadas e inactivas.                   | Solo las cuentas aprobadas y activas ofrecen «Contraseña temporal».                                                 |
| PER-18 | La API rechaza la contraseña temporal.                          | El mensaje aparece en un `role="alert"` y no se muestra ninguna contraseña.                                         |

La API se prueba contra PostgreSQL real, incluidos los criterios de aceptación
de la card:

- Una cuenta aprobada inicia sesión; una rechazada recibe 403 `CUENTA_INACTIVA`.
- Un miembro desactivado recibe 401 en su siguiente petición y no puede volver a
  iniciar sesión; las sesiones del admin no se tocan.
- Cambiar el rol borra las sesiones del miembro.
- Un admin recibe 409 `CAMBIO_PROPIO` al desactivarse o quitarse el rol, sin
  cambios ni sesiones borradas.
- Un empleado recibe 403 en `GET`, `POST …/aprobacion` y `PATCH`, sin cambios.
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

**Estado de VIS-05:** completado (JOS-64), en Chrome a 1440, 375 y 320 px. Se
corrigieron dos fallos de la tabla: las celdas con `overflow-wrap: anywhere`
partían palabras («Empl eado») incluso a 1440 px, y los textos ocultos de los
botones, con posición absoluta, ensanchaban la página a 501 px en móvil. Ahora
las celdas usan `break-word` y la tabla, `position: relative`, así que se
desplaza dentro de su región sin mover la página.
