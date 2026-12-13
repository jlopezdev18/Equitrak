# UI de inicio de sesión y registro de Equitrak

**Etapa:** interfaz de usuario. **Estado:** UI implementada con pruebas
automatizadas y revisión visual completada (VIS-01 y VIS-06). **Rama:** `feature/login-registro`.

## 1. Objetivo y plantillas obligatorias

Construir en React con TypeScript las vistas de inicio de sesión y registro, con navegación,
controles interactivos y validación local de los formularios.

Se utilizarán estas plantillas como base obligatoria:

- [equitrak-login.html](../equitrak-login.html): vista inicial de inicio de sesión.
- [equitrak-register.html](../equitrak-register.html): vista de registro.

Se conservarán la marca, el logotipo, la fotografía de maquinaria, la paleta,
la tipografía, la distribución adaptable, los textos de los formularios, sus
campos, enlaces inferiores y controles. La única diferencia es el primer campo
del login: «Correo o teléfono» en lugar de «Correo electrónico», porque no
todos los empleados tienen correo (JOS-73,
[ADR 0018](adr/0018-ingreso-con-correo-o-telefono.md)). La lógica de interacción se adaptará a componentes
y estado de React, compartiendo las partes comunes de las dos vistas.

Todo el código React seguirá `vercel:react-best-practices`, según
[AGENTS.md](../AGENTS.md). Se aplicará `vercel-composition-patterns` cuando
corresponda a la composición de componentes reutilizables. Los formularios se
manejan con `react-hook-form`, con tipos para sus valores y reglas de validación
local. Los componentes y pruebas usan `.tsx`; las utilidades y configuración, `.ts`.

Los estilos se organizan en `frontend/src/features/auth/auth.css`, acotados a
`.auth-page`. Los colores y espacios compartidos se definen en
`frontend/src/index.css`. Se mantienen foco visible, mensajes asociados a cada
campo, breakpoints adaptables y soporte para movimiento reducido.

## 2. Alcance de esta etapa

- Mostrar los formularios de inicio de sesión y registro en español.
- Alternar entre vistas mediante los enlaces inferiores de las plantillas.
- Mostrar u ocultar cada contraseña de forma independiente.
- Validar los campos y presentar mensajes de ayuda o error.
- Permitir el uso de los formularios mediante teclado.
- Reflejar el estado de «Recordarme» y de la aceptación de términos y privacidad.
- Mostrar avisos de vista previa al usar términos y privacidad. «¿Olvidó su
  contraseña?» indica que debe comunicarse con un admin (JOS-41).
- Enviar el registro a `POST /api/auth/registro`, que crea una cuenta pendiente
  de admin (JOS-36, ADR 0006 y ADR 0018), y mostrar los errores del servidor
  junto a su campo. Los empleados no se registran: los crea un admin desde
  «Personal» ([personal.md](personal.md)).
- Iniciar sesión con el correo o el teléfono en `POST /api/auth/login` (JOS-73)
  y pasar al dashboard; cerrar sesión
  con `POST /api/auth/logout` (JOS-37, ADR 0006). La sesión se guarda en el
  servidor y el navegador solo recibe su cookie `httpOnly`.
- Restablecer la contraseña con una contraseña temporal que genera un admin
  desde «Personal» ([personal.md](personal.md)). Quien entra con ella pasa a la
  pantalla obligatoria `/cambiar-contrasena` y la cambia con
  `POST /api/auth/contrasena` (JOS-41, ADR 0006). La recuperación por SMS o
  correo queda fuera de alcance.
- Mantener el diseño legible y utilizable en escritorio y móvil.

Los formularios tendrán estados inicial, edición, validación incorrecta y
envío a la API, con el aviso de su resultado.

## 3. Campos y validación local

Las reglas de esta etapa siguen los formularios de las plantillas. Se definen
una sola vez, como esquemas Zod, en
[shared/src/autenticacion.ts](../shared/src/autenticacion.ts): `loginSchema`,
`registroSchema` y `cambioContrasenaSchema`. Los formularios los aplican con `zodResolver` de
react-hook-form, y el backend valida con ellos las peticiones (ADR 0002).
Validan sin transformar los valores: se envían tal como se escribieron.

### Inicio de sesión

| Campo o control              | Comportamiento esperado                                                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Correo o teléfono            | Obligatorio. Con @, correo válido; sin @, teléfono de al menos 7 dígitos, con espacios, guiones o «+». Se ignoran espacios externos. |
| Contraseña                   | Obligatoria; inicialmente oculta. Se conserva exactamente lo escrito.                                                                |
| Mostrar u ocultar contraseña | Alterna la visibilidad y actualiza el nombre accesible y `aria-pressed`.                                                             |
| Recordarme                   | Inicialmente desmarcado. Marcado, la sesión dura 30 días; si no, hasta cerrar el navegador.                                          |
| ¿Olvidó su contraseña?       | Indica que debe comunicarse con un administrador para que le genere una contraseña temporal.                                         |

El login exige una contraseña no vacía. La longitud mínima del registro no se
aplica a este formulario.

El campo se envía como `identifier`. El backend busca por correo lo que lleva @,
y lo demás por teléfono, comparando los dígitos con la función SQL
`telefono_digitos`: «9999-0000», «99990000» y «+504 9999 0000» son el mismo
teléfono. Admins y empleados entran de las dos formas.

### Registro

El formulario se presenta en una sola columna: nombre y apellido, correo
electrónico, teléfono de contacto, contraseña y confirmar contraseña, en ese
orden. Contraseña y confirmar contraseña ocupan filas consecutivas de ancho
completo. La navegación entre vistas se realiza con los enlaces inferiores.

| Campo o control                     | Comportamiento esperado                                                                                                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nombre y apellido                   | Obligatorio; una cadena vacía o formada solo por espacios es inválida. No se exige un número fijo de palabras.                                                                                          |
| Correo electrónico                  | Obligatorio y con formato de correo válido; se ignoran espacios externos al validar. Se admiten proveedores de correo personales.                                                                       |
| Teléfono de contacto                | Obligatorio y con al menos 7 caracteres después de quitar espacios externos, siguiendo la validación del prototipo. Único en el personal: un teléfono ya registrado responde 409 `TELEFONO_REGISTRADO`. |
| Contraseña                          | Obligatoria, con un mínimo de 8 caracteres, como indica la plantilla. Inicialmente oculta; se conserva exactamente lo escrito.                                                                          |
| Confirmar contraseña                | Obligatoria y con coincidencia exacta con la contraseña. Inicialmente oculta.                                                                                                                           |
| Mostrar u ocultar contraseñas       | Cada botón controla únicamente su campo y conserva el valor introducido.                                                                                                                                |
| Aceptación de términos y privacidad | Inicialmente desmarcada; debe marcarse para completar la validación local.                                                                                                                              |
| Enlaces a términos y privacidad     | Muestran los avisos de vista previa correspondientes.                                                                                                                                                   |

### Cambio de la contraseña temporal

Pantalla `/cambiar-contrasena`, con el diseño de autenticación (`.auth-page`) y
sin plantilla propia: la marca y la fotografía del login, un aviso con el nombre
de la cuenta y el formulario «Cambiar contraseña». Usa `cambioContrasenaSchema`,
con los nombres y mensajes del registro.

| Campo o control               | Comportamiento esperado                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------ |
| Nueva contraseña              | Obligatoria, con un mínimo de 8 caracteres. Inicialmente oculta y con el foco al abrir la vista. |
| Confirmar contraseña          | Obligatoria y con coincidencia exacta con la nueva contraseña. Inicialmente oculta.              |
| Mostrar u ocultar contraseñas | Cada botón controla únicamente su campo.                                                         |
| Cerrar sesión                 | Cierra la sesión con `POST /api/auth/logout` y vuelve al login; sin conexión, lo avisa.          |

Reglas (ADR 0006):

- Generar una contraseña temporal marca la cuenta con `debe_cambiar_contrasena`
  y borra todas sus sesiones. La contraseña anterior deja de servir.
- El login con la contraseña temporal crea la sesión normalmente y responde con
  `debeCambiarContrasena: true`; la vista pasa a `/cambiar-contrasena`.
- Hasta que la cambie, `requiereSesion` responde 403 `CONTRASENA_TEMPORAL` en
  toda la API salvo `GET /api/auth/yo` y `POST /api/auth/contrasena`.
  `POST /api/auth/logout` no exige sesión. En el frontend, la ruta raíz del
  personal lleva a `/cambiar-contrasena`, y esa vista lleva al login sin sesión
  y al dashboard si la contraseña no es temporal.
- `POST /api/auth/contrasena` recibe `{ password, passwordConfirm }` y responde
  200 con la cuenta ya sin `debeCambiarContrasena`. La sesión actual sigue
  abierta y las demás de la cuenta se borran. La vista pasa al dashboard.
- Errores: 400 `VALIDACION` con un mensaje por campo; 400 `CONTRASENA_REPETIDA`
  en `campos.password` si la nueva es la misma temporal, que el admin conoce;
  409 `CONTRASENA_NO_TEMPORAL` si la cuenta no tiene una contraseña temporal
  (cambiar una contraseña normal queda fuera de esta etapa); 401 sin sesión, y
  la vista vuelve al login.
- `GET /api/auth/yo` y `POST /api/auth/login` devuelven la cuenta con
  `debeCambiarContrasena`.

### Mensajes y navegación

- Un campo inválido muestra un mensaje comprensible y se identifica mediante
  `aria-invalid`; el primer campo inválido recibe el foco al enviar.
- Los mensajes se anuncian mediante una región de estado accesible, como en las
  plantillas.
- Al editar los datos se limpia el feedback anterior para permitir la corrección.
- Al cambiar entre formularios se limpian los errores y el foco pasa al primer
  campo de la vista seleccionada.
- Un login válido se envía a la API. Si las credenciales son correctas, la vista
  pasa a `/dashboard`. Si no, o si la cuenta está pendiente o desactivada, el
  mensaje del servidor aparece en la región de estado y el formulario conserva
  los datos escritos. El mensaje de credenciales incorrectas («Correo
  electrónico, teléfono o contraseña incorrectos.») no revela si el correo o el
  teléfono están registrados.
- `/dashboard` y las demás vistas del personal están dentro del layout de la
  aplicación ([layout.md](layout.md)), cuya cabecera tiene el botón «Cerrar
  sesión». Sin sesión, llevan al login.
- Con una sesión vigente, `/login` y `/registro` llevan a `/dashboard`. Si la API
  no responde, se muestra el formulario.
- Un registro válido se envía a la API. Si la cuenta de admin se crea, se avisa
  que quedó pendiente de aprobación; si la API rechaza un campo, como un correo ya
  registrado, el error aparece junto a ese campo. En ambos casos el formulario
  permanece en su vista.
- Los botones para mostrar contraseñas y cambiar de vista no envían el formulario.

## 4. Casos de prueba a implementar

Los casos UI-01 a UI-23, UI-31 y UI-32 están automatizados en
[routes.test.tsx](../frontend/src/routes.test.tsx), y UI-24 a UI-30, del cambio
de la contraseña temporal, en
[ChangePasswordForm.test.tsx](../frontend/src/features/auth/ChangePasswordForm.test.tsx),
con Vitest, React Testing Library, user-event y jsdom. Las pruebas que llegan a la API sustituyen `fetch`
por respuestas simuladas. Los endpoints tienen pruebas de integración contra
PostgreSQL en [routes.test.ts](../backend/src/modules/auth/routes.test.ts). Cada ID aparece en el nombre de su prueba, y varios
casos están parametrizados. Las reglas de cada campo también tienen pruebas
unitarias en [autenticacion.test.ts](../shared/src/autenticacion.test.ts).

Para la contraseña temporal (JOS-41), las pruebas de la API comprueban contra
PostgreSQL que:

- El login con la contraseña temporal responde `debeCambiarContrasena: true`, y
  con ella la API responde 403 `CONTRASENA_TEMPORAL` salvo en `GET /api/auth/yo`
  y `POST /api/auth/contrasena`
  ([middleware.test.ts](../backend/src/modules/auth/middleware.test.ts)).
- Tras el cambio, la misma sesión accede con normalidad, la contraseña nueva
  inicia sesión y la temporal no, y las demás sesiones de la cuenta se cierran.
- Una confirmación inválida, repetir la temporal o una cuenta sin contraseña
  temporal no cambian nada.
- `generarContrasenaTemporal` usa 12 caracteres sin 0, O, 1, I ni l, cumple
  `cambioContrasenaSchema` y no se repite
  ([contrasenas.test.ts](../backend/src/modules/auth/contrasenas.test.ts)).

| ID    | Acción o condición                                                                                        | Resultado observable                                                                                                                                                                                       |
| ----- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI-01 | Abrir la vista de login.                                                                                  | Formulario, etiquetas y controles de `equitrak-login.html`, con «Correo o teléfono» como campo de texto; únicamente el enlace inferior para cambiar de vista, contraseña oculta y «Recordarme» desmarcado. |
| UI-02 | Abrir la vista de registro.                                                                               | Los cinco campos de `equitrak-register.html` en el orden definido, etiqueta «Correo electrónico», contraseñas ocultas y términos desmarcados.                                                              |
| UI-03 | Usar los enlaces inferiores «Regístrese aquí» e «Inicie sesión aquí».                                     | Solo aparece el formulario seleccionado, se limpian errores y el foco llega al primer campo. Los controles son enlaces accesibles mediante teclado.                                                        |
| UI-04 | Pulsar mostrar u ocultar en cada uno de los tres campos de contraseña.                                    | Solo cambia la visibilidad del campo elegido; se conserva su valor y se actualizan su nombre accesible y `aria-pressed`.                                                                                   |
| UI-05 | Recorrer los formularios con teclado y enviarlos con campos inválidos.                                    | Controles con etiquetas, interacción mediante teclado y foco en el primer campo inválido, identificado con `aria-invalid`.                                                                                 |
| UI-06 | Enviar registro con cada campo obligatorio vacío o con texto formado solo por espacios donde corresponda. | Se muestra el error correspondiente y no aparece feedback de validación completada.                                                                                                                        |
| UI-07 | Introducir un correo con formato inválido en cada formulario.                                             | Se identifica el campo y se muestra el mensaje de correo inválido.                                                                                                                                         |
| UI-08 | Introducir contraseñas de 7 y 8 caracteres en el registro.                                                | La primera se rechaza y la segunda supera la regla de longitud. Se conserva el texto escrito, incluidos espacios.                                                                                          |
| UI-09 | Enviar contraseñas distintas o términos sin aceptar.                                                      | Mensaje específico para cada condición; no aparece feedback de validación completada.                                                                                                                      |
| UI-10 | Enviar login sin correo o sin contraseña.                                                                 | Mensaje del campo correspondiente; probar cada ausencia por separado.                                                                                                                                      |
| UI-11 | Introducir un teléfono vacío, de 6 caracteres y de 7 caracteres después de quitar espacios externos.      | Se rechazan los dos primeros y el último supera la regla de longitud de la plantilla.                                                                                                                      |
| UI-12 | Enviar login con datos válidos, con «Recordarme» marcado y desmarcado.                                    | Se envía `POST /api/auth/login` con los datos y la vista pasa a `/dashboard`, que muestra la cuenta de la sesión.                                                                                          |
| UI-13 | Enviar registro con todos los campos válidos, contraseñas coincidentes y términos aceptados.              | Se envía `POST /api/auth/registro` con los datos y se avisa que la cuenta quedó pendiente de aprobación, sin abandonar la vista de registro.                                                               |
| UI-14 | Editar los datos después de un error o aviso.                                                             | Se limpia el feedback anterior y el formulario permite una nueva validación. Probar ambas vistas.                                                                                                          |
| UI-15 | Marcar y desmarcar «Recordarme».                                                                          | El control refleja el estado elegido y no altera los valores de los campos.                                                                                                                                |
| UI-16 | Usar «¿Olvidó su contraseña?», términos y privacidad.                                                     | «¿Olvidó su contraseña?» indica que debe comunicarse con un administrador; términos y privacidad muestran su aviso de vista previa. El formulario sigue visible.                                           |
| UI-17 | Enviar registro con un correo que la API responde como ya registrado (409).                               | El correo se marca con `aria-invalid` y el mensaje del servidor aparece junto a él; no se avisa de una cuenta creada.                                                                                      |
| UI-18 | Enviar registro y que la API rechace varios campos (400).                                                 | Cada mensaje del servidor aparece junto a su campo, y solo esos campos se marcan como inválidos.                                                                                                           |
| UI-19 | Enviar registro cuando la API responde 500 o no hay conexión.                                             | Aviso del error en la región de estado; el formulario permanece visible y conserva los datos escritos.                                                                                                     |
| UI-20 | Enviar login con credenciales incorrectas (401), una cuenta pendiente (403) o sin conexión.               | Aviso del servidor o de conexión en la región de estado; se permanece en `/login` y se conservan los datos escritos.                                                                                       |
| UI-21 | Abrir `/dashboard` sin una sesión válida.                                                                 | `GET /api/auth/yo` responde 401 y la vista pasa a `/login`.                                                                                                                                                |
| UI-22 | Pulsar «Cerrar sesión» en la cabecera, con y sin conexión.                                                | Se envía `POST /api/auth/logout` y la vista vuelve a `/login`; sin conexión, se avisa y se permanece en el dashboard.                                                                                      |
| UI-23 | Abrir `/login` o `/registro` con una sesión vigente, y `/login` sin conexión.                             | Con sesión, la vista pasa a `/dashboard`; sin conexión, se muestra el formulario de login.                                                                                                                 |
| UI-24 | Iniciar sesión con una contraseña temporal.                                                               | La vista pasa a `/cambiar-contrasena`, con el nombre de la cuenta, los dos campos ocultos y el foco en «Nueva contraseña».                                                                                 |
| UI-25 | Abrir `/dashboard`, `/personal` o `/login` con la sesión de una contraseña temporal.                      | La vista pasa a `/cambiar-contrasena`.                                                                                                                                                                     |
| UI-26 | Abrir `/cambiar-contrasena` sin sesión o con una contraseña normal.                                       | Sin sesión, la vista pasa a `/login`; con una contraseña normal, a `/dashboard`.                                                                                                                           |
| UI-27 | Enviar el cambio vacío, con 7 caracteres, sin confirmación o con una confirmación distinta.               | Mensaje y `aria-invalid` en el campo correspondiente, que recibe el foco; no se envía nada a la API.                                                                                                       |
| UI-28 | Enviar una contraseña nueva válida y confirmada.                                                          | Se envía `POST /api/auth/contrasena` con los valores tal como se escribieron y la vista pasa a `/dashboard`.                                                                                               |
| UI-29 | La API rechaza la contraseña por repetir la temporal (400), no hay conexión o la sesión ya no existe.     | El error aparece junto a «Nueva contraseña»; sin conexión, en la región de estado con los datos conservados; sin sesión, la vista pasa a `/login`.                                                         |
| UI-30 | Pulsar «Cerrar sesión» en la pantalla de cambio, con y sin conexión.                                      | Se envía `POST /api/auth/logout` y la vista vuelve a `/login`; sin conexión, se avisa en un `role="alert"` y se permanece en la pantalla.                                                                  |
| UI-31 | Escribir en el login algo que no es correo ni teléfono, como «correo-invalido» o «123456».                | «Por favor, ingrese un correo electrónico o un teléfono válido.» junto al campo; no se envía nada a la API.                                                                                                |
| UI-32 | Iniciar sesión con el teléfono «+504 9999-0000».                                                          | Se envía `identifier` tal como se escribió y la vista pasa a `/dashboard`.                                                                                                                                 |

Las pruebas usarán consultas por etiquetas, roles y nombres accesibles y
comprobarán resultados visibles. Se evitarán aserciones sobre clases CSS o
detalles internos de hooks. Los casos UI-01 y UI-02 verifican estructura y
contenido; la comparación visual se realizará por separado.

### Revisión visual

| ID     | Comprobación                                                            | Resultado esperado                                                                                                                                                                                                    |
| ------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VIS-01 | Comparar las vistas React con las dos plantillas en escritorio y móvil. | Misma identidad visual y distribución; registro en una columna con contraseña y confirmación una debajo de la otra, campos legibles, controles accesibles, sin desbordamiento y con estados de foco y error visibles. |
| VIS-06 | Revisar `/cambiar-contrasena` en escritorio y móvil.                    | Mismo diseño que el login, aviso legible sobre el formulario, «Cerrar sesión» con el estilo de los enlaces inferiores y foco y errores visibles.                                                                      |

**Estado de VIS-01 y VIS-06:** completados (JOS-64). Se compararon en Chrome, a
1440 y 375 px, las vistas de React con capturas de las dos plantillas, también
con los errores de validación a la vista. A 1440 px coincidían píxel a píxel; tras
la revisión solo difieren los colores corregidos abajo (menos del 1 % de los
píxeles) y el foco inicial: la plantilla de registro enfoca «Nombre y apellido»
al cargar, y React solo enfoca el primer campo al cambiar de vista (UI-03). A
375 px el contenido es el mismo, pero la plantilla mantiene `.auth` con el alto
de la pantalla bajo la foto y obliga a desplazarse; React lo ajusta al
contenido. Ninguna vista desborda a 375 px y todas se recorren con el teclado
con el foco visible.

La revisión cambió cuatro colores de texto que no alcanzaban el contraste AA de
WCAG (4.5:1 en texto pequeño) y el borde de un control que no alcanzaba 3:1:

- «Regístrese aquí», «Inicie sesión aquí», «Cerrar sesión» y los enlaces a
  términos y privacidad pasan del naranja `--color-accent` (3.2:1) a
  `--color-accent-dark` (#b9531f, 4.6:1), el que la plantilla ya usa en
  «¿Olvidó su contraseña?».
- El pie (#839099, 2.8:1) y los textos de ejemplo de los campos (#83919a,
  3.2:1) pasan a `--color-muted` (4.7:1 y 5.5:1).
- Las etiquetas de la foto («Control de alquileres»…) tenían un velo blanco al
  10 % y, sobre las zonas claras de la foto, el texto quedaba en 3.5:1. Un velo
  oscuro al 30 % lo lleva a 6.5:1, medido sobre la captura.
- El borde de las casillas sin marcar (#9eacb1, 2.3:1) pasa a `--color-muted`.

El borde de los campos de texto (#cad4d7, 1.5:1) sigue el de la plantilla: se
anotó en JOS-64 como mejora pendiente.

## 5. Orden de trabajo mediante TDD

1. Implementar UI-01 y UI-02 mientras se adaptan las plantillas a React.
2. Implementar navegación, visibilidad de contraseñas y teclado: UI-03 a UI-05.
3. Añadir las validaciones locales de UI-06 a UI-11, un caso a la vez.
4. Completar feedback y controles adicionales: UI-12 a UI-16.
5. Realizar VIS-01 y ajustar el diseño a las plantillas.

Para cada caso: ejecutar la prueba y comprobar el fallo esperado, implementar
lo necesario, volver a ejecutarla y refactorizar manteniéndola en verde. Se
adaptarán las pruebas de la pantalla inicial de Vite al reemplazarla por estas
vistas.

## 6. Verificación y criterio de finalización

Ejecutar las pruebas de esta etapa desde la raíz:

```bash
npm run test:frontend
```

Dentro de `frontend/`, ejecutar también:

```bash
npm run test:watch
npm run typecheck
npm run lint
npm run build
```

El modo `test:watch` se usa durante el desarrollo y se detiene al terminar.

La etapa estará terminada cuando UI-01 a UI-32 estén implementados y pasen,
la comprobación de tipos, el lint y la compilación finalicen correctamente y
se complete VIS-01 contra ambas plantillas. VIS-01 y VIS-06 están completados.
