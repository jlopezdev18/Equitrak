# Gestión de clientes

**Card:** JOS-43. **Estado:** implementado con pruebas automatizadas; revisión
visual completada (VIS-04, JOS-64).

## 1. Objetivo

El personal registra, busca y edita los clientes: personas o empresas que
alquilan equipos y reciben recordatorios por WhatsApp (CONTEXT.md). Nada se borra: un
cliente se marca como inactivo y conserva su historial (ADR 0012).

## 2. Reglas

Las valida `clienteSchema` de `shared/src/clientes.ts`, que usan el formulario y
la API:

- Todos los campos son obligatorios: nombre, tipo (persona o empresa),
  documento, teléfono y dirección. Se guardan sin los espacios externos.
- El **documento** es único. Un duplicado responde 409 `DOCUMENTO_REGISTRADO`
  con el error en el campo `documento`, y el formulario lo muestra junto a él.
- El **teléfono** se guarda en E.164, el formato que acepta Twilio (ADR 0017).
  `normalizarTelefono` ignora espacios, guiones, puntos y paréntesis:
  - 8 dígitos sin «+» son un número de Honduras: `9999-0000` → `+50499990000`.
  - Con «+», el número ya trae su código de país: `+1 555 123 4567` →
    `+15551234567`.
  - Cualquier otro valor es un error del campo. La base de datos lo comprueba
    también con `clientes_telefono_e164`.
- Un cliente **inactivo** sigue apareciendo en la lista, con su estado, y
  conserva sus alquileres y facturas. No se le crean alquileres nuevos.

## 3. API

Todas las rutas exigen sesión (`requiereSesion`) y cualquier miembro del
personal las usa. Los errores siguen el formato común (ADR 0011).

| Método y ruta                  | Cuerpo o consulta                                         | Respuesta                                                   |
| ------------------------------ | --------------------------------------------------------- | ----------------------------------------------------------- |
| `GET /api/clientes`            | `?pagina=1&limite=20&busqueda=&activo=true\|false`        | 200 `{ datos, pagina, limite, total }`, ordenada por nombre |
| `GET /api/clientes/:id`        |                                                           | 200 cliente, o 404 `NO_ENCONTRADO`                          |
| `POST /api/clientes`           | `{ nombre, tipo, documento, telefono, direccion }`        | 201 cliente, 400 `VALIDACION` o 409 `DOCUMENTO_REGISTRADO`  |
| `PUT /api/clientes/:id`        | Los mismos campos                                         | 200 cliente, 400, 404 o 409                                 |
| `PUT /api/clientes/:id/activo` | `{ activo: false }` para inactivar, `true` para reactivar | 200 cliente, 400 o 404                                      |

- `limite` va de 1 a 100 y vale 20 si se omite.
- `busqueda` encuentra el texto en el nombre o el documento, sin distinguir
  mayúsculas, y sus dígitos en el teléfono: `9999-0000` encuentra
  `+50499990000`.
- Para elegir el cliente de un alquiler, la lista se pide con `?activo=true`.

### Interfaz para otros módulos

`backend/src/modules/clientes/index.ts` exporta:

- `obtenerCliente(db, id)`: el cliente, activo o no, o `null`. Para mostrar el
  historial de alquileres y facturas.
- `obtenerClienteActivo(db, id)`: el cliente solo si está activo, o `null`.
- `obtenerClientesActivos(db)`: los clientes activos ordenados por nombre. El
  formulario de reserva solo ofrece estos ([alquileres.md](alquileres.md)). Al
  reservar, alquileres usa `obtenerCliente` para distinguir un cliente que no
  existe (400) de uno inactivo (409 `CLIENTE_INACTIVO`).
- `obtenerClientes(db, ids)`: los clientes de esos ids que existen, activos o
  no, ordenados por nombre. La lista de alquileres lo usa para mostrar el
  cliente de cada alquiler y para su filtro por cliente, en una sola consulta.
- `obtenerTelefono(db, id)`: el teléfono en E.164, o `null`. Lo usan las
  notificaciones para enviar los mensajes por WhatsApp.

## 4. Vistas

Viven en `frontend/src/features/clientes/` y sustituyen la página provisional
de Clientes. Los datos llegan con loaders y se guardan con actions (ADR 0007).

- `/clientes`: tabla con el cliente (sus iniciales, el nombre y el documento
  debajo), el tipo, el teléfono y el estado. La búsqueda, el filtro de estado y
  la página están en la URL, así que se pueden compartir y el botón Atrás los
  recupera. Los filtros aplicados se ven como chips que se quitan uno a uno o
  con «Limpiar filtros». Sin clientes, un estado vacío ofrece registrar el
  primero o ver todos. Usa los componentes de listas de `components/ui`
  ([layout.md](layout.md), sección 3).
- `/clientes/nuevo` y `/clientes/:id/editar`: formulario con react-hook-form y
  `clienteSchema`, en dos secciones numeradas («Datos del cliente» y
  «Contacto») con la barra de acciones fija al pie (JOS-78). El teléfono se
  envía ya normalizado. Los errores, locales o
  de la API, aparecen junto a su campo y el foco pasa al primero.
- `/clientes/:id`: cabecera de resumen (JOS-78) con el nombre, el estado, la
  fecha de registro y, como datos clave, el tipo, el documento, el teléfono y
  la dirección; sus acciones son «Editar» y «Marcar como inactivo» o
  «Reactivar». Un cliente inactivo muestra un aviso.
  - La tarjeta «Alquileres» lista sus alquileres más recientes en una lista
    compacta: «Alquiler n.º 12» enlazado a su detalle, la obra, las fechas, el
    estado (con «Vencido» si lo está) y el total. Los pide a
    `GET /api/alquileres?cliente=:id`, la primera página de la lista de
    alquileres ([alquileres.md](alquileres.md)), sin cambiar la API. Si hay más,
    enlaza a la lista de alquileres filtrada por el cliente.
- Un cliente que no existe muestra «Cliente no encontrado» dentro del layout. Si
  la sesión caducó, la vista pasa a `/login`.

## 5. Casos de prueba

Automatizados en `frontend/src/features/clientes/*.test.tsx` y, los de la API,
en [routes.test.ts](../backend/src/modules/clientes/routes.test.ts),
[index.test.ts](../backend/src/modules/clientes/index.test.ts) y
[clientes.test.ts](../shared/src/clientes.test.ts).

| ID     | Acción o condición                                                  | Resultado observable                                                                                                       |
| ------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| CLI-01 | Abrir `/clientes`.                                                  | Tabla con el cliente (nombre y documento), tipo, teléfono `+504 9999-0000` y estado; el nombre abre el detalle.            |
| CLI-02 | Abrir la lista sin clientes.                                        | «Aún no hay clientes registrados.» en la región `status`, sin tabla, y «Registrar el primer cliente».                      |
| CLI-03 | Buscar `9999-0000`.                                                 | La URL pasa a `?busqueda=9999-0000` y la lista muestra las coincidencias, o «Sin resultados» con «Ver todos los clientes». |
| CLI-04 | Elegir «Inactivos» y buscar.                                        | Solo aparecen los clientes inactivos.                                                                                      |
| CLI-05 | Pulsar «Siguiente» con más de 20 resultados.                        | «Mostrando 1–20 de 45»; se muestra la página 2 de N y se conserva la búsqueda.                                             |
| CLI-06 | Pulsar «Nuevo cliente».                                             | Se abre el formulario vacío, con «Persona» marcado.                                                                        |
| CLI-07 | Registrar un cliente con el teléfono `9999-0000`.                   | Se envía `+50499990000` y se abre el detalle del cliente.                                                                  |
| CLI-08 | Enviar el formulario vacío.                                         | Cada campo muestra su error, asociado con `aria-describedby`; el foco pasa a Nombre.                                       |
| CLI-09 | Registrar un documento que ya existe, o sin conexión.               | «Ya existe un cliente con este documento.» junto al campo, con el foco en él; o el aviso de conexión.                      |
| CLI-10 | Editar el teléfono de un cliente, o pulsar «Cancelar».              | El formulario trae los datos actuales; al guardar vuelve al detalle con el cambio.                                         |
| CLI-11 | Abrir el detalle de un cliente.                                     | Tipo, documento, teléfono, dirección, estado y fecha de registro, con «Editar».                                            |
| CLI-12 | Pulsar «Marcar como inactivo» y luego «Reactivar».                  | El estado cambia, aparece el aviso de cliente inactivo y se anuncia el resultado.                                          |
| CLI-13 | Abrir un cliente que no existe, o con la sesión caducada.           | «Cliente no encontrado» dentro del layout; o la vista pasa a `/login`.                                                     |
| CLI-14 | Abrir `?busqueda=lempira&activo=false` y quitar el chip del estado. | Chips «Búsqueda: lempira» y «Estado: Inactivos»; quitar uno lo quita de la URL y actualiza la lista.                       |
| CLI-15 | Pulsar «Limpiar filtros».                                           | La URL queda sin filtros y la lista completa.                                                                              |
| DET-01 | Abrir el detalle de un cliente con alquileres.                      | La lista «Alquileres», del más reciente al más antiguo, con su número enlazado, obra, fechas, estado y total.              |
| DET-02 | Abrir un cliente con más alquileres de los que caben.               | «Se muestran los N más recientes de T.» y «Ver todos sus alquileres» lleva a `/alquileres?cliente=:id`.                    |
| DET-03 | Abrir un cliente sin alquileres.                                    | «Este cliente aún no tiene alquileres.» sin lista.                                                                         |
| FRM-02 | Abrir «Nuevo cliente».                                              | Secciones «Datos del cliente» y «Contacto» (`fieldset`) y «Registrar cliente» y «Cancelar» en la barra fija.               |

### Revisión visual

| ID     | Comprobación                                                          | Resultado esperado                                                                                                        |
| ------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| VIS-04 | Revisar la lista, el detalle y el formulario en escritorio y a 320px. | Paleta del layout, foco visible, la tabla se desplaza en horizontal sin desbordar la página y los campos ocupan el ancho. |

**Estado de VIS-04:** completado (JOS-64), en Chrome a 1440, 375 y 320 px, sin
cambios: la tabla se desplaza dentro de su región, los campos ocupan el ancho,
el foco es visible y los errores aparecen junto a su campo.
