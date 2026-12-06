// Interfaz que usa catálogo al dar de alta un equipo y al listarlos (docs/equipos.md).
import { describe, expect, it } from 'vitest'
import { baseDeLaApi, baseDePruebas } from '../../test/base-de-pruebas.ts'
import { crearEquipo, crearPersonal } from '../../test/datos-de-prueba.ts'
import {
  equiposConEstado,
  obtenerEstadosFisicos,
  registrarAlta,
  UBICACION_BODEGA,
} from './index.ts'
import { estadosEquipo, historialEstado } from './schema.ts'

describe('registrarAlta', () => {
  it('deja el equipo disponible en la bodega y lo anota en el historial con su responsable', async () => {
    const { id: equipoId } = await crearEquipo()
    const { id: personalId } = await crearPersonal()

    await baseDeLaApi().transaction((tx) => registrarAlta(tx, { equipoId, personalId }))

    expect(await baseDePruebas().select().from(estadosEquipo)).toMatchObject([
      { equipoId, estadoFisico: 'disponible', ubicacionDeclarada: UBICACION_BODEGA },
    ])
    expect(await baseDePruebas().select().from(historialEstado)).toMatchObject([
      {
        equipoId,
        estadoAnterior: null,
        estadoNuevo: 'disponible',
        ubicacion: UBICACION_BODEGA,
        nota: 'Alta del equipo.',
        personalId,
      },
    ])
  })

  it('no deja nada si la transacción del alta se revierte', async () => {
    const { id: equipoId } = await crearEquipo()
    const { id: personalId } = await crearPersonal()

    await expect(
      baseDeLaApi().transaction(async (tx) => {
        await registrarAlta(tx, { equipoId, personalId })
        throw new Error('Falló el alta.')
      }),
    ).rejects.toThrow('Falló el alta.')

    expect(await baseDePruebas().select().from(estadosEquipo)).toEqual([])
    expect(await baseDePruebas().select().from(historialEstado)).toEqual([])
  })
})

/** Equipo con su estado actual, como lo deja seguimiento. */
async function equipoEn(estadoFisico: 'disponible' | 'alquilado', ubicacionDeclarada = 'Bodega') {
  const { id } = await crearEquipo()
  await baseDePruebas()
    .insert(estadosEquipo)
    .values({ equipoId: id, estadoFisico, ubicacionDeclarada })
  return id
}

describe('obtenerEstadosFisicos', () => {
  it('devuelve el estado físico y la ubicación declarada de cada equipo pedido', async () => {
    const enBodega = await equipoEn('disponible')
    const enObra = await equipoEn('alquilado', 'Residencial Los Pinos')
    await equipoEn('disponible')

    const estados = await obtenerEstadosFisicos(baseDeLaApi(), [enBodega, enObra, 999])

    expect(estados).toEqual(
      new Map([
        [enBodega, { estadoFisico: 'disponible', ubicacionDeclarada: 'Bodega' }],
        [enObra, { estadoFisico: 'alquilado', ubicacionDeclarada: 'Residencial Los Pinos' }],
      ]),
    )
  })

  it('no consulta la base si no se pide ningún equipo', async () => {
    expect(await obtenerEstadosFisicos(baseDeLaApi(), [])).toEqual(new Map())
  })
})

describe('equiposConEstado', () => {
  it('devuelve los ids de los equipos con ese estado físico', async () => {
    const primero = await equipoEn('alquilado')
    await equipoEn('disponible')
    const segundo = await equipoEn('alquilado')

    const ids = await equiposConEstado(baseDeLaApi(), 'alquilado')

    expect(ids.toSorted((a, b) => a - b)).toEqual([primero, segundo])
    expect(await equiposConEstado(baseDeLaApi(), 'en_mantenimiento')).toEqual([])
  })
})
