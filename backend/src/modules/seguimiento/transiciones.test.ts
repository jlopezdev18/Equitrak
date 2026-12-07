// Tabla de transiciones del estado físico (docs/arquitectura/uml.md, sección 3).
import { estadosFisicos, type EstadoFisico } from '@equitrak/shared'
import { describe, expect, it } from 'vitest'
import { transicionPermitida } from './transiciones.ts'

/** Las transiciones del diagrama de estados del equipo, sin «reservado», que se calcula. */
const permitidas: [EstadoFisico, EstadoFisico, string][] = [
  ['disponible', 'alquilado', 'entrega'],
  ['alquilado', 'disponible', 'devolución en buen estado'],
  ['alquilado', 'en_mantenimiento', 'devolución con daños'],
  ['disponible', 'en_mantenimiento', 'se abre una orden'],
  ['en_mantenimiento', 'disponible', 'se cierra la orden'],
  ['disponible', 'fuera_de_servicio', 'baja'],
  ['alquilado', 'fuera_de_servicio', 'baja'],
  ['en_mantenimiento', 'fuera_de_servicio', 'baja'],
  ['fuera_de_servicio', 'disponible', 'reactivación'],
]

const todas = estadosFisicos.flatMap((de) => estadosFisicos.map((a) => [de, a] as const))

const noPermitidas = todas.filter(
  ([de, a]) => !permitidas.some(([desde, hacia]) => desde === de && hacia === a),
)

describe('transicionPermitida', () => {
  it.each(permitidas)('permite pasar de %s a %s (%s)', (de, a) => {
    expect(transicionPermitida(de, a)).toBe(true)
  })

  it.each(noPermitidas)('no permite pasar de %s a %s', (de, a) => {
    expect(transicionPermitida(de, a)).toBe(false)
  })

  it('no permite quedarse en el mismo estado ni salir de fuera de servicio salvo a disponible', () => {
    expect(noPermitidas).toEqual(
      expect.arrayContaining([
        ['disponible', 'disponible'],
        ['alquilado', 'alquilado'],
        ['fuera_de_servicio', 'alquilado'],
        ['fuera_de_servicio', 'en_mantenimiento'],
        ['en_mantenimiento', 'alquilado'],
      ]),
    )
    expect(noPermitidas).toHaveLength(16 - permitidas.length)
  })
})
