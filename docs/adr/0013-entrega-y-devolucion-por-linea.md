# Entrega y devolución por línea de alquiler

**Estado:** aceptada · **Fecha:** 2026-11-19

Un alquiler puede incluir equipos con fechas distintas; por ejemplo, una
excavadora del 1 al 10 y una compactadora del 5 al 8. Por eso **cada línea de
alquiler se entrega y se devuelve por separado**, con su propio cargo por
retraso, y el estado del alquiler se deduce de sus líneas.

## Decisión

- **Línea:** `reservada → entregada → devuelta`, o `cancelada` si se cancela el
  alquiler. Entregar o devolver una línea cambia el estado físico de su equipo.
- **Alquiler:** `reservado` mientras ninguna línea se ha entregado, `entregado`
  desde la primera entrega y `devuelto` cuando vuelven todas las líneas. Solo se
  puede cancelar si ninguna línea se ha entregado.
- **Factura:** una por alquiler, emitida al devolver la última línea, con el
  cargo por retraso de cada una.
- **Recordatorios:** se envían por línea, según su fecha de fin.

## Opciones consideradas

- **Mismas fechas para todo el alquiler:** modelo más simple, pero el equipo que
  vuelve antes quedaría bloqueado hasta que vuelva el último, y un pedido con
  fechas distintas tendría que partirse en varios alquileres.
