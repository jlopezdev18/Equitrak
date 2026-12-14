import { describe, expect, it } from 'vitest'
import { porcentajesDelInventario } from './inventario.ts'

const sinEquipos = {
  disponible: 0,
  reservado: 0,
  alquilado: 0,
  en_mantenimiento: 0,
  fuera_de_servicio: 0,
}

describe('porcentajesDelInventario', () => {
  it('da el porcentaje exacto de cada estado cuando no hay que redondear', () => {
    expect(
      porcentajesDelInventario({
        disponible: 12,
        reservado: 3,
        alquilado: 7,
        en_mantenimiento: 1,
        fuera_de_servicio: 2,
      }),
    ).toEqual({
      disponible: 48,
      reservado: 12,
      alquilado: 28,
      en_mantenimiento: 4,
      fuera_de_servicio: 8,
    })
  })

  it('reparte el redondeo para que los porcentajes sumen 100', () => {
    const porcentajes = porcentajesDelInventario({
      ...sinEquipos,
      disponible: 1,
      reservado: 1,
      alquilado: 1,
    })

    expect(porcentajes).toEqual({ ...sinEquipos, disponible: 34, reservado: 33, alquilado: 33 })
  })

  it('da el punto que falta al estado con el mayor resto', () => {
    const porcentajes = porcentajesDelInventario({
      ...sinEquipos,
      disponible: 2,
      reservado: 1,
      fuera_de_servicio: 4,
    })

    // 28.57, 14.29 y 57.14: el resto mayor es el de disponible.
    expect(porcentajes).toEqual({
      ...sinEquipos,
      disponible: 29,
      reservado: 14,
      fuera_de_servicio: 57,
    })
  })

  it('sin equipos, cada estado tiene 0 %', () => {
    expect(porcentajesDelInventario(sinEquipos)).toEqual(sinEquipos)
  })
})
