# ADR 0013: Entrega y devolución por línea de alquiler

**Estado:** aceptada · **Fecha:** 2026-11-19

## Contexto

Un alquiler puede incluir equipos con fechas distintas; por ejemplo, una
excavadora del 1 al 10 y una compactadora del 5 al 8. Si todo el alquiler se
entregara y devolviera a la vez, la compactadora quedaría bloqueada hasta que
vuelva la excavadora, y un pedido con fechas distintas tendría que partirse en
varios alquileres.

## Decisión

**Cada línea de alquiler se entrega y se devuelve por separado**, con su propio
cargo por retraso, y el estado del alquiler se deduce de sus líneas.

- **Línea:** `reservada → entregada → devuelta`, o `cancelada` si se cancela el
  alquiler. Entregar o devolver una línea cambia el estado físico de su equipo.
- **Alquiler:** `reservado` mientras ninguna línea se ha entregado, `entregado`
  desde la primera entrega y `devuelto` cuando vuelven todas las líneas. Solo se
  puede cancelar si ninguna línea se ha entregado.
- **Factura:** una por alquiler, emitida al devolver la última línea, con el
  cargo por retraso de cada una.
- **Recordatorios:** se envían por línea, según su fecha de fin.

### Opciones consideradas

- **Mismas fechas para todo el alquiler:** modelo más simple, pero el equipo que
  vuelve antes quedaría bloqueado hasta que vuelva el último.

## Consecuencias

**Positivas**

- Un equipo devuelto antes queda disponible de inmediato para otro alquiler.
- Un pedido del cliente es un solo alquiler y una sola factura, aunque sus
  equipos tengan fechas distintas.

**Negativas**

- Hay dos máquinas de estados (línea y alquiler) que deben mantenerse
  coherentes en la misma transacción.
- La factura espera a la última devolución, así que un alquiler largo no se
  factura hasta el final.
