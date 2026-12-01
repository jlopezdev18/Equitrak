# Estado físico guardado y «reservado» calculado

**Estado:** aceptada · **Fecha:** 2026-11-19

Un equipo puede tener varias reservas en fechas distintas, o estar alquilado
ahora y reservado para la semana siguiente. Por eso solo se guarda el **estado
físico** (`disponible`, `alquilado`, `en_mantenimiento`, `fuera_de_servicio`), y
**reservado** se calcula a partir de las reservas futuras.

## Estado mostrado

Se toma el primero que se cumpla:

1. fuera de servicio
2. en mantenimiento
3. alquilado
4. reservado, si tiene un alquiler en estado reservado con fechas futuras
5. disponible

## Opciones consideradas

- **Guardar `reservado` como estado:** bloquearía el equipo desde que se reserva
  hasta que empieza el alquiler, aunque esté libre esos días, y no permite
  representar varias reservas.

## Consecuencias

- La disponibilidad para un rango de fechas se calcula con las líneas de
  alquiler y la garantiza la restricción del [ADR 0004](0004-drizzle-y-restriccion-de-solapes.md).
- Abrir una orden de mantenimiento sobre un equipo con reservas próximas está
  permitido, pero se avisa al personal con las reservas afectadas.
- Cada cambio de estado físico o de ubicación declarada se registra en el
  historial de estado, con fecha y miembro del personal.
