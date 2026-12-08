// Interfaz que usan alquileres y seguimiento (docs/arquitectura/c4.md).
import { describe, expect, it } from 'vitest'
import { baseDeLaApi } from '../../test/base-de-pruebas.ts'
import { crearCategoria, crearEquipo } from '../../test/datos-de-prueba.ts'
import {
  obtenerEquipo,
  obtenerEquipos,
  obtenerEquiposConAlta,
  obtenerTodosLosEquipos,
} from './index.ts'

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

describe('obtenerEquiposConAlta', () => {
  it('devuelve cada equipo con su categoría y el día de su alta en Tegucigalpa', async () => {
    const excavadoras = await crearCategoria({ nombre: 'Excavadoras' })
    const compactadoras = await crearCategoria({ nombre: 'Compactadoras' })
    // 03:00 UTC del 2 de marzo es todavía 1 de marzo en Tegucigalpa (UTC-6).
    const excavadora = await crearEquipo({
      categoriaId: excavadoras.id,
      codigoInterno: 'EXC-001',
      nombre: 'Excavadora CAT 320',
      creadoEn: new Date('2027-03-02T03:00:00Z'),
    })
    const compactadora = await crearEquipo({
      categoriaId: compactadoras.id,
      codigoInterno: 'COM-001',
      nombre: 'Rodo compactador',
      creadoEn: new Date('2027-01-15T18:00:00Z'),
    })

    expect(await obtenerEquiposConAlta(baseDeLaApi())).toEqual([
      {
        id: compactadora.id,
        codigoInterno: 'COM-001',
        nombre: 'Rodo compactador',
        categoriaId: compactadoras.id,
        categoria: 'Compactadoras',
        fechaAlta: '2027-01-15',
      },
      {
        id: excavadora.id,
        codigoInterno: 'EXC-001',
        nombre: 'Excavadora CAT 320',
        categoriaId: excavadoras.id,
        categoria: 'Excavadoras',
        fechaAlta: '2027-03-01',
      },
    ])
  })
})
