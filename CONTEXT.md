# Equitrak

Sistema interno de una empresa de alquiler de maquinaria y equipos. El personal
registra el catálogo, los clientes y los alquileres, y sigue el estado y la
ubicación de cada equipo desde que sale hasta que vuelve.

## Personas

**Personal**:
Quien usa Equitrak: los empleados y administradores de la empresa de alquiler.
Es el único tipo de usuario que inicia sesión.
_Evitar_: usuario (a secas), operador

**Admin**:
Miembro del personal que aprueba cuentas, define tarifas, anula facturas, da de
baja equipos y consulta los reportes.
_Evitar_: superusuario, gerente

**Empleado**:
Miembro del personal que gestiona equipos, clientes, alquileres, mantenimiento y
pagos en el día a día.
_Evitar_: operario, vendedor

**Cuenta pendiente**:
Cuenta de admin creada desde el registro que aún no puede usarse porque otro
admin no la ha aprobado. Las cuentas de empleado las crea un admin ya aprobadas.
_Evitar_: cuenta inactiva, solicitud

**Cliente**:
Persona o empresa que alquila equipos. No inicia sesión; el personal la
registra y recibe recordatorios por WhatsApp.
_Evitar_: usuario, arrendatario, cuenta

## Equipos

**Equipo**:
Unidad física e individual de maquinaria, identificada por su código interno y
número de serie, con su propio estado, ubicación e historial.
_Evitar_: máquina, activo, producto, artículo

**Categoría**:
Grupo de equipos del mismo tipo, como excavadoras o compactadoras.
_Evitar_: tipo, familia, modelo

**Tarifa diaria**:
Precio por día completo de alquiler de un equipo.
_Evitar_: precio, costo

**Estado físico**:
Situación real del equipo que el personal registra: disponible, alquilado, en
mantenimiento o fuera de servicio.
_Evitar_: estatus

**Estado mostrado**:
Estado que ve el personal: el estado físico, o «reservado» cuando un equipo
disponible tiene una reserva futura.
_Evitar_: estado calculado, estado visible

**Fuera de servicio**:
Estado físico de un equipo dado de baja por un admin; deja de poder alquilarse
pero conserva su historial.
_Evitar_: eliminado, borrado, inactivo

**Ubicación declarada**:
Lugar donde el personal indica que está un equipo: la obra de un alquiler o la
bodega de la empresa.
_Evitar_: posición, GPS, localización

**Historial de estado**:
Registro de cada cambio de estado físico y de ubicación de un equipo, con fecha
y miembro del personal responsable.
_Evitar_: bitácora, log, seguimiento

## Alquileres

**Alquiler**:
Acuerdo con un cliente para usar uno o más equipos durante días completos. Su
estado (reservado, entregado o devuelto) se deduce de sus líneas, salvo cuando
se cancela antes de entregar ninguna.
_Evitar_: contrato, renta, pedido, orden

**Reserva**:
Alquiler en estado reservado: programado para fechas futuras y aún no entregado.
No es un concepto aparte del alquiler.
_Evitar_: apartado, booking

**Línea de alquiler**:
Parte de un alquiler que corresponde a un equipo, con sus propias fechas, la
tarifa diaria acordada y su propia entrega y devolución.
_Evitar_: detalle, ítem

**Entrega**:
Momento en que el equipo de una línea de alquiler sale hacia la obra y pasa a
estar alquilado.
_Evitar_: despacho, salida, check-out

**Devolución**:
Momento en que el equipo de una línea de alquiler vuelve a la empresa; queda
disponible o en mantenimiento según su condición.
_Evitar_: retorno, check-in, recepción

**Cargo por retraso**:
Importe que se cobra por cada día de atraso en la devolución, igual a la tarifa
diaria por los días de atraso.
_Evitar_: multa, penalización, mora

**Alquiler vencido**:
Alquiler con al menos una línea entregada cuya fecha de fin ya pasó sin que el
equipo haya vuelto.
_Evitar_: atrasado, moroso

## Facturación

**Factura**:
Comprobante interno, con numeración propia, que la empresa emite al cliente al
registrar la devolución de la última línea de un alquiler. No es una factura
fiscal del SAR.
_Evitar_: recibo, cuenta, cobro

**ISV**:
Impuesto sobre ventas que la factura muestra sobre el subtotal, con la tasa
vigente al emitirla. La tasa la fija el admin; mientras no fije otra, es el
15 %.
_Evitar_: IVA, impuesto (a secas)

**Factura anulada**:
Factura que un admin dejó sin efecto, con un motivo. Conserva su número, sus
datos y sus pagos, pero no cuenta en los ingresos ni admite pagos nuevos.
_Evitar_: factura cancelada, factura borrada

**Pago**:
Abono que el cliente hace a una factura en efectivo o por transferencia; una
factura admite varios pagos parciales.
_Evitar_: cobro, abono, transacción

**Saldo**:
Lo que falta por pagar de una factura: su total menos la suma de sus pagos.
Una factura vigente con saldo 0 está **pagada**.
_Evitar_: deuda, balance, adeudo

## Mantenimiento

**Orden de mantenimiento**:
Registro de un trabajo de mantenimiento preventivo o correctivo sobre un equipo,
con su descripción, coste y fechas de apertura y cierre.
_Evitar_: reparación, ticket, servicio

## Notificaciones y reportes

**Recordatorio**:
Mensaje de WhatsApp que recibe el cliente un día antes de la fecha de fin de una línea de
alquiler entregada.
_Evitar_: alerta, notificación (a secas)

**Aviso de vencimiento**:
Mensaje de WhatsApp que recibe el cliente cuando una línea de su alquiler pasa a estar vencida.
_Evitar_: cobranza, alerta

**Utilización**:
Porcentaje de días en que un equipo o una categoría estuvo alquilado dentro de
un rango de fechas. Un día cuenta si el equipo tenía una línea entregada, de la
entrega a la devolución; los días posibles van desde su alta, y los equipos
fuera de servicio no cuentan.
_Evitar_: ocupación, rendimiento

**Ingresos del mes**:
Lo facturado en un mes por las facturas no anuladas emitidas en él, con su ISV,
lo cobrado de esas facturas y el saldo pendiente.
_Evitar_: ventas, ganancias
