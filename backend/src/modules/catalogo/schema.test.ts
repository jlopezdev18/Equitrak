import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { baseDePruebas } from '../../test/base-de-pruebas.ts'
import { crearCategoria, crearEquipo, errorDeBase } from '../../test/datos-de-prueba.ts'
import { categorias } from './schema.ts'

describe('tabla categorias', () => {
  it('rechaza un nombre repetido sin distinguir mayúsculas', async () => {
    await crearCategoria({ nombre: 'Excavadoras' })

    expect(await errorDeBase(crearCategoria({ nombre: 'excavadoras' }))).toEqual({
      codigo: '23505',
      restriccion: 'categorias_nombre_unico',
    })
  })

  it('no permite borrar una categoría con equipos', async () => {
    const { categoriaId } = await crearEquipo()

    const borrado = baseDePruebas().delete(categorias).where(eq(categorias.id, categoriaId))

    expect(await errorDeBase(borrado)).toMatchObject({ codigo: '23503' })
  })
})

describe('tabla equipos', () => {
  it('guarda la tarifa diaria en lempiras con 2 decimales', async () => {
    const equipo = await crearEquipo({ tarifaDiaria: '1500.5' })

    expect(equipo.tarifaDiaria).toBe('1500.50')
  })

  it.each([
    ['codigoInterno', 'equipos_codigo_interno_unique'],
    ['numeroSerie', 'equipos_numero_serie_unique'],
  ] as const)('rechaza un %s repetido', async (columna, restriccion) => {
    await crearEquipo({ [columna]: 'REPETIDO' })

    expect(await errorDeBase(crearEquipo({ [columna]: 'REPETIDO' }))).toEqual({
      codigo: '23505',
      restriccion,
    })
  })

  it.each(['0', '-1.00'])('rechaza la tarifa diaria %s', async (tarifaDiaria) => {
    expect(await errorDeBase(crearEquipo({ tarifaDiaria }))).toEqual({
      codigo: '23514',
      restriccion: 'equipos_tarifa_positiva',
    })
  })

  it('rechaza una categoría que no existe', async () => {
    expect(await errorDeBase(crearEquipo({ categoriaId: 999 }))).toMatchObject({
      codigo: '23503',
    })
  })
})
