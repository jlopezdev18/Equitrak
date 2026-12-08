import { describe, expect, it } from 'vitest'
import { estadoMostrado } from './estado-mostrado.ts'

describe('estadoMostrado (ADR 0008)', () => {
  it.each([
    ['fuera_de_servicio', 'fuera_de_servicio', true],
    ['fuera_de_servicio', 'fuera_de_servicio', false],
    ['en_mantenimiento', 'en_mantenimiento', true],
    ['en_mantenimiento', 'en_mantenimiento', false],
    ['alquilado', 'alquilado', true],
    ['alquilado', 'alquilado', false],
  ] as const)(
    'un equipo %s se muestra %s, tenga o no una reserva futura (%s)',
    (estadoFisico, esperado, tieneReservaFutura) => {
      expect(estadoMostrado({ estadoFisico, tieneReservaFutura })).toBe(esperado)
    },
  )

  it('un equipo disponible con una reserva futura se muestra reservado', () => {
    expect(estadoMostrado({ estadoFisico: 'disponible', tieneReservaFutura: true })).toBe(
      'reservado',
    )
  })

  it('un equipo disponible sin reservas futuras se muestra disponible', () => {
    expect(estadoMostrado({ estadoFisico: 'disponible', tieneReservaFutura: false })).toBe(
      'disponible',
    )
  })
})
