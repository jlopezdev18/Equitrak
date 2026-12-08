// Interfaz que usan alquileres y seguimiento (docs/arquitectura/c4.md).
import { describe, expect, it } from 'vitest'
import { baseDeLaApi } from '../../test/base-de-pruebas.ts'
import { crearEquipo } from '../../test/datos-de-prueba.ts'
import { obtenerEquipo, obtenerEquipos, obtenerTodosLosEquipos } from './index.ts'

describe('obtenerEquipo', () => {
  it('devuelve el equipo con su tarifa diaria en lempiras', async () => {
    const { id, categoriaId } = await crearEquipo({
      codigoInterno: 'EXC-001',
      numeroSerie: 'CAT0320D2001',
      nombre: 'Excavadora CAT 320',
      tarifaDiaria: '4500',
    })

    expect(await obtenerEquipo(baseDeLaApi(), id)).toEqual({
      id,
      categoriaId,
      codigoInterno: 'EXC-001',
      numeroSerie: 'CAT0320D2001',
      nombre: 'Excavadora CAT 320',
      tarifaDiaria: '4500.00',
    })
  })

  it('devuelve null si no existe', async () => {
    expect(await obtenerEquipo(baseDeLaApi(), 999)).toBeNull()
  })
})

describe('obtenerEquipos', () => {
  it('devuelve los equipos pedidos que existen, ordenados por id', async () => {
    const primero = await crearEquipo({ tarifaDiaria: '1500' })
    await crearEquipo()
    const tercero = await crearEquipo({ tarifaDiaria: '800.5' })

    const encontrados = await obtenerEquipos(baseDeLaApi(), [tercero.id, 999, primero.id])

    expect(encontrados.map(({ id, tarifaDiaria }) => ({ id, tarifaDiaria }))).toEqual([
      { id: primero.id, tarifaDiaria: '1500.00' },
      { id: tercero.id, tarifaDiaria: '800.50' },
    ])
  })

  it('devuelve una lista vacía si no se pide ningún equipo', async () => {
    expect(await obtenerEquipos(baseDeLaApi(), [])).toEqual([])
  })
})

describe('obtenerTodosLosEquipos', () => {
  it('devuelve todos los equipos ordenados por código interno, con su tarifa diaria', async () => {
    const segundo = await crearEquipo({ codigoInterno: 'EXC-002', tarifaDiaria: '4500' })
    const primero = await crearEquipo({ codigoInterno: 'COM-001', tarifaDiaria: '1800.5' })

    const equipos = await obtenerTodosLosEquipos(baseDeLaApi())

    expect(equipos.map(({ id, tarifaDiaria }) => ({ id, tarifaDiaria }))).toEqual([
      { id: primero.id, tarifaDiaria: '1800.50' },
      { id: segundo.id, tarifaDiaria: '4500.00' },
    ])
  })
})
