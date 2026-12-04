# ADR 0008: Estado físico guardado y «reservado» calculado

**Estado:** aceptada · **Fecha:** 2026-11-19

## Contexto

Un equipo puede tener varias reservas en fechas distintas, o estar alquilado
ahora y reservado para la semana siguiente. Si «reservado» fuera un estado más
del equipo, no podría representar varias reservas y bloquearía el equipo desde
que se reserva hasta que empieza el alquiler, aunque esté libre esos días.

## Decisión

Solo se guarda el **estado físico** del equipo (`disponible`, `alquilado`,
`en_mantenimiento`, `fuera_de_servicio`). **Reservado** se calcula a partir de
las reservas futuras.

El estado mostrado es el primero que se cumpla:

1. fuera de servicio
2. en mantenimiento
3. alquilado
4. reservado, si tiene un alquiler en estado reservado con fechas futuras
5. disponible

Lo calcula el módulo `alquileres`, que conoce las reservas, a partir del estado
físico que le da `seguimiento`.

### Opciones consideradas

- **Guardar `reservado` como estado:** bloquearía el equipo antes de tiempo y no
  permite representar varias reservas.

## Consecuencias

**Positivas**

- Un equipo puede tener cualquier número de reservas sin bloquear los días
  libres entre ellas.
- La disponibilidad para un rango de fechas se calcula con las líneas de
  alquiler y la garantiza la restricción del
  [ADR 0004](0004-drizzle-y-restriccion-de-solapes.md).
- `seguimiento` no depende de `alquileres`, así que no hay ciclo entre módulos.

**Negativas**

- El estado mostrado no se puede leer de una columna: cada listado debe
  calcularlo con una consulta a las reservas.
- Abrir una orden de mantenimiento sobre un equipo con reservas próximas está
  permitido, pero hay que avisar al personal con las reservas afectadas.
- Cada cambio de estado físico o de ubicación declarada debe registrarse en el
  historial de estado, con fecha y miembro del personal.
