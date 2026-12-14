# Manual de usuario de Equitrak

Guía breve para el personal de la empresa de alquiler: el **empleado**, que
atiende los alquileres día a día, y el **admin**, que además gestiona el
personal, las tarifas, las facturas y los reportes. El admin puede hacer todo lo
que hace un empleado.

Equitrak está en https://equitrak-xi.vercel.app. Para probarlo en local con
datos de ejemplo, siga la [puesta en marcha del README](../README.md#puesta-en-marcha-desde-cero)
y [los datos de demostración](datos-demo.md). Los términos (alquiler, línea,
estado mostrado, ubicación declarada) se definen en el [glosario](../CONTEXT.md).

## Contenido

1. [Primeros pasos](#1-primeros-pasos)
2. [Empleado](#2-empleado)
3. [Admin](#3-admin)
4. [Mensajes automáticos al cliente](#4-mensajes-automáticos-al-cliente)
5. [Casos de uso cubiertos](#5-casos-de-uso-cubiertos)

## 1. Primeros pasos

### Obtener una cuenta

- **Empleado:** un admin crea su cuenta en **Personal** con su teléfono y, si
  lo tiene, su correo (ver [Crear un empleado](#crear-un-empleado)). Le entrega
  la contraseña, que ya sirve para entrar.
- **Admin:** en el inicio de sesión, pulse **Regístrese aquí** (`/registro`).
  Escriba su nombre completo, correo, teléfono y una contraseña de 8 caracteres
  o más, repítala, acepte los términos y pulse **Crear cuenta**. La cuenta queda
  **pendiente**: no puede iniciar sesión hasta que otro admin la apruebe.

### Iniciar sesión

1. En `/login`, escriba su correo o su teléfono, y su contraseña. El teléfono
   se puede escribir con o sin guiones, espacios o +504.
2. Marque **Recordarme** si usa su propio equipo: la sesión dura 30 días. Sin
   marcarlo, se cierra al cerrar el navegador.
3. Pulse **Iniciar sesión**. Llegará al **Dashboard**.

Si un admin le dio una **contraseña temporal**, al entrar Equitrak le pide
elegir una nueva antes de seguir.

### Moverse por la aplicación

La cabecera muestra las secciones: Dashboard, Equipos, Clientes, Alquileres,
Facturas y Mantenimiento; el admin ve además Personal y Reportes. En el móvil,
están tras el botón **Menú**. Para cerrar la sesión, pulse el círculo con sus
iniciales, arriba a la derecha, y elija **Cerrar sesión**.

Todas las vistas se usan con el teclado. Los errores aparecen junto al campo que
hay que corregir, y los avisos de resultado («Pago registrado…») se leen también
con lector de pantalla.

## 2. Empleado

### Consultar el estado de los equipos

- El **Dashboard** le saluda con la fecha de hoy y muestra, en **Inventario**,
  cuántos equipos hay en cada estado (Disponible, Reservado, Alquilado, En
  mantenimiento y Fuera de servicio) y qué porcentaje son del total. Cada
  estado enlaza a la lista de equipos filtrada. Si hay alquileres vencidos,
  aparecen arriba en un aviso rojo. La **Agenda** muestra en dos pestañas,
  **Hoy** y **Mañana**, las entregas y devoluciones previstas; cambie de día con
  un clic o con las flechas del teclado. Los **Accesos rápidos** llevan a Nueva
  reserva, Registrar equipo, Nuevo cliente y Registrar pago; el admin ve además
  Crear empleado.
- En **Equipos**, busque por código, nombre o serie, y filtre por categoría o
  estado. «Reservado» indica un equipo con una reserva activa en sus fechas
  próximas, aunque siga en la bodega. Los filtros aplicados aparecen como
  etiquetas debajo de la búsqueda: pulse la **×** de una para quitarla, o
  **Limpiar filtros** para quitarlas todas. Lo mismo vale en **Clientes** y
  **Alquileres**. En el teléfono, la lista de equipos (y la de facturas) se
  muestra como tarjetas.
- El detalle de un equipo resume arriba su estado, su tarifa y su **ubicación
  declarada**. Debajo están el **historial de estado**, una línea de tiempo con
  quién cambió qué y cuándo, y sus órdenes de mantenimiento.

### Gestionar equipos

- **Nuevo equipo:** código interno, número de serie, nombre, categoría y tarifa
  diaria. El equipo queda **disponible** en la «Bodega».
- **Editar:** desde el detalle. El empleado no puede cambiar la tarifa diaria:
  aparece como solo lectura.
- **Actualizar ubicación:** en el detalle, escriba la **nueva ubicación** y, si
  quiere, una nota. Queda en el historial.

### Gestionar clientes

- En **Clientes**, **Nuevo cliente**: nombre, tipo (persona o empresa),
  documento, teléfono y dirección. El teléfono recibe los mensajes por WhatsApp.
- Desde el detalle, **Editar** o **Marcar como inactivo**. Un cliente inactivo
  no recibe alquileres nuevos; **Reactivar** lo devuelve. El detalle también
  lista sus alquileres más recientes.

### Crear una reserva

1. En **Alquileres**, pulse **Nueva reserva**.
2. Elija el cliente y escriba la obra.
3. En cada **línea**, elija las fechas de inicio y de fin y después el equipo:
   la lista solo ofrece los equipos libres en esas fechas. Use **Añadir equipo**
   para más líneas; cada una puede tener sus propias fechas.
4. Revise los días, el importe de cada línea y el **total estimado** en el
   **Resumen**, y pulse **Reservar** en la barra del pie. Se abre el detalle del alquiler, en estado **Reservado**.

Si otra persona reservó el mismo equipo en esas fechas mientras tanto, el aviso
aparece junto a esa línea y no se guarda nada.

### Cancelar una reserva

En el detalle de un alquiler **reservado**, pulse **Cancelar reserva** y
**Confirmar cancelación**. Las fechas quedan libres. Un alquiler con algún equipo
ya entregado no se puede cancelar.

### Registrar una entrega

En el detalle del alquiler, sección **Entregas**, pulse **Registrar entrega** en
la línea y **Confirmar entrega**. El equipo pasa a **alquilado** en la obra. Una
línea solo se entrega desde su día de inicio; antes dice «Se entrega desde
el …».

### Registrar una devolución

1. En la sección **Devoluciones**, pulse **Registrar devolución** en la línea.
2. Revise los **días de atraso** y el **cargo por retraso**, que Equitrak
   calcula para hoy.
3. Elija la **condición del equipo**: en buen estado, vuelve **disponible** a la
   bodega; con daños, queda **en mantenimiento**. Añada una nota si hace falta.
4. Confirme. Al devolver la **última línea**, Equitrak **emite la factura** y el
   aviso termina en «Se emitió la factura EQ-…».

### Registrar un pago

1. Abra la factura desde **Facturas** o desde el detalle del alquiler.
2. En **Cobro**, escriba el **monto** (como máximo, el saldo pendiente) o pulse
   **Usar el saldo completo**, y elija el **método de pago**: efectivo o
   transferencia.
3. Pulse **Registrar pago**. El aviso indica el saldo que queda o que la factura
   quedó pagada.

En **Facturas**, las pestañas **Todas**, **Pendientes** y **Pagadas** filtran la
lista, y la columna **Cobro** muestra cuánto se ha cobrado de cada factura.
**Imprimir** saca solo el comprobante, sin la navegación ni el cobro.

### Gestionar órdenes de mantenimiento

- **Abrir orden:** en **Mantenimiento** o en el detalle del equipo. Elija el
  equipo, el tipo (correctiva o preventiva) y describa el trabajo. El equipo
  pasa a **en mantenimiento**. Si tiene reservas próximas, la orden las lista
  para avisar al cliente.
- **Ver las órdenes:** **Mantenimiento** muestra cada orden como una tarjeta,
  con su tipo, su equipo y los días que lleva abierta. Si pasa de una semana,
  los días salen **en rojo**. Las pestañas **Abiertas**, **Cerradas** y
  **Todas** filtran la lista.
- **Cerrar orden:** pulse **Cerrar orden** en su tarjeta, o abra su detalle.
  Escriba el **coste final** y cierre. El equipo vuelve a estar **disponible**.

## 3. Admin

### Crear un empleado

1. En **Personal**, pulse **Crear empleado**.
2. Escriba su nombre y apellido, su teléfono, su correo si lo tiene, y una
   contraseña de 8 caracteres o más, dos veces.
3. Pulse **Crear empleado**. La cuenta queda activa: entréguele la contraseña en
   persona y podrá entrar con su teléfono o su correo.

Cada teléfono y cada correo pertenecen a una sola cuenta. Un empleado no puede
pasar a admin: hay que crearle una cuenta de admin aparte.

### Aprobar cuentas pendientes

Las cuentas creadas desde el registro son de admin. En **Personal**, las que
esperan aprobación aparecen arriba, en un recuadro aparte: pulse **Aprobar** o
**Rechazar** en cada una. La pestaña **Pendientes** las lista todas. En
**Todos**, **Desactivar** impide que un miembro inicie sesión y cierra sus
sesiones abiertas, y **Reactivar** lo deshace.

### Restablecer una contraseña

En **Personal**, pulse **Contraseña temporal** en la fila del miembro y
**Generar**. La contraseña aparece **una sola vez**: cópiela con **Copiar
contraseña** y entréguela en persona. Al iniciar sesión con ella, el miembro
debe elegir una nueva.

### Definir categorías y tarifas

- En **Equipos → Categorías**, cree una **Nueva categoría**, renómbrela o
  elimínela si no tiene equipos.
- La **tarifa diaria** de cada equipo solo la cambia un admin, desde **Editar**.
  Cambiarla no modifica los alquileres ya reservados, que conservan la tarifa
  con que se crearon.

### Dar de baja un equipo

En el detalle del equipo, sección **Dar de baja**, escriba el motivo y pulse
**Confirmar baja**. El equipo queda **fuera de servicio** y no se puede
reservar. **Reactivar** lo devuelve a disponible. Los equipos no se borran:
conservan su historial.

### Anular una factura

En el detalle de la factura, pulse **Anular factura**, escriba el **motivo** y
confirme. La factura conserva su número, sus líneas y sus pagos, muestra el aviso
«Factura anulada» y deja de contar en los ingresos. No admite más pagos.

### Fijar la tasa de ISV

En **Facturas → Tasa de ISV**, escriba la nueva tasa y guárdela. Se aplica a las
facturas que se emitan desde entonces; las anteriores conservan la suya. Si no
se fija ninguna, se usa el 15 %.

### Consultar reportes

En **Reportes** hay cuatro pestañas, cada una con un gráfico y una tabla que se
ordena pulsando su encabezado:

- **Utilización:** el porcentaje de días alquilados de cada equipo o categoría
  en un rango de fechas (por defecto, los últimos 30 días).
- **Ingresos:** lo facturado, el ISV, lo cobrado y el saldo pendiente por mes
  (por defecto, los últimos 6 meses), con tarjetas de totales, un gráfico de lo
  facturado y lo cobrado, y una fila **Total** al pie de la tabla. No cuenta las
  facturas anuladas.
- **Alquileres vencidos:** las líneas que debían haber vuelto, con el teléfono
  del cliente y los días de atraso.
- **Equipos en mantenimiento:** las órdenes abiertas y el coste de las cerradas
  por mes.

En Ingresos y en el coste de mantenimiento, los botones **3 meses**, **6 meses**
y **Este año** cambian el rango sin escribir los meses. **Imprimir** imprime el
reporte abierto sin la navegación, las pestañas ni los filtros.

## 4. Mensajes automáticos al cliente

Cada hora, Equitrak revisa los alquileres y envía por WhatsApp al teléfono del
cliente:

- un **recordatorio** el día antes de la fecha de fin de cada equipo entregado;
- un **aviso de vencimiento** cuando un equipo entregado no se devolvió en su
  fecha.

Cada mensaje se envía una sola vez por equipo. Los equipos devueltos, las
reservas y las cancelaciones no reciben mensajes. Si el envío falla, se reintenta
en la siguiente hora. El personal no tiene que hacer nada: basta con que el
teléfono del cliente esté bien escrito.

## 5. Casos de uso cubiertos

Los casos de uso del [diagrama UML](arquitectura/uml.md#1-casos-de-uso) y dónde
se explican:

| Caso de uso                                  | Actor           | Sección                                                                   |
| -------------------------------------------- | --------------- | ------------------------------------------------------------------------- |
| Registrarse (cuenta pendiente de admin)      | Admin           | [Obtener una cuenta](#obtener-una-cuenta)                                 |
| Iniciar sesión                               | Empleado        | [Iniciar sesión](#iniciar-sesión)                                         |
| Gestionar equipos                            | Empleado        | [Gestionar equipos](#gestionar-equipos)                                   |
| Gestionar clientes                           | Empleado        | [Gestionar clientes](#gestionar-clientes)                                 |
| Crear reserva                                | Empleado        | [Crear una reserva](#crear-una-reserva)                                   |
| Cancelar reserva                             | Empleado        | [Cancelar una reserva](#cancelar-una-reserva)                             |
| Registrar entrega                            | Empleado        | [Registrar una entrega](#registrar-una-entrega)                           |
| Registrar devolución                         | Empleado        | [Registrar una devolución](#registrar-una-devolución)                     |
| Calcular cargo por retraso                   | Incluido        | [Registrar una devolución](#registrar-una-devolución), paso 2             |
| Emitir factura                               | Extiende        | [Registrar una devolución](#registrar-una-devolución), paso 4             |
| Registrar pago                               | Empleado        | [Registrar un pago](#registrar-un-pago)                                   |
| Actualizar ubicación declarada               | Empleado        | [Gestionar equipos](#gestionar-equipos)                                   |
| Gestionar órdenes de mantenimiento           | Empleado        | [Gestionar órdenes de mantenimiento](#gestionar-órdenes-de-mantenimiento) |
| Consultar estado de equipos                  | Empleado        | [Consultar el estado de los equipos](#consultar-el-estado-de-los-equipos) |
| Crear cuentas de empleado                    | Admin           | [Crear un empleado](#crear-un-empleado)                                   |
| Aprobar cuentas pendientes                   | Admin           | [Aprobar cuentas pendientes](#aprobar-cuentas-pendientes)                 |
| Restablecer contraseña                       | Admin           | [Restablecer una contraseña](#restablecer-una-contraseña)                 |
| Definir categorías y tarifas                 | Admin           | [Definir categorías y tarifas](#definir-categorías-y-tarifas)             |
| Dar de baja un equipo                        | Admin           | [Dar de baja un equipo](#dar-de-baja-un-equipo)                           |
| Anular factura                               | Admin           | [Anular una factura](#anular-una-factura)                                 |
| Fijar la tasa de ISV                         | Admin           | [Fijar la tasa de ISV](#fijar-la-tasa-de-isv)                             |
| Consultar reportes                           | Admin           | [Consultar reportes](#consultar-reportes)                                 |
| Enviar recordatorios y avisos de vencimiento | Reloj y cliente | [Mensajes automáticos al cliente](#4-mensajes-automáticos-al-cliente)     |
