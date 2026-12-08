// Interfaz que usa catálogo al dar de alta un equipo y al listarlos (docs/equipos.md).
import { asc } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { baseDeLaApi, baseDePruebas } from '../../test/base-de-pruebas.ts'
import { crearEquipo, crearPersonal } from '../../test/datos-de-prueba.ts'
import {
  cambiarEstado,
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
async function equipoEn(
  estadoFisico: (typeof estadosEquipo.$inferInsert)['estadoFisico'],
  ubicacionDeclarada = 'Bodega',
) {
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

function historial() {
  return baseDePruebas().select().from(historialEstado).orderBy(asc(historialEstado.id))
}

describe('cambiarEstado', () => {
  it('cambia el estado y la ubicación, y lo anota en el historial con su responsable', async () => {
    const equipoId = await equipoEn('disponible')
    const { id: personalId } = await crearPersonal()

    await baseDeLaApi().transaction((tx) =>
      cambiarEstado(tx, {
        equipoId,
        estadoNuevo: 'alquilado',
        ubicacion: 'Residencial Los Pinos',
        nota: 'Entrega del alquiler 12.',
        personalId,
      }),
    )

    expect(await baseDePruebas().select().from(estadosEquipo)).toMatchObject([
      { equipoId, estadoFisico: 'alquilado', ubicacionDeclarada: 'Residencial Los Pinos' },
    ])
    expect(await historial()).toMatchObject([
      {
        equipoId,
        estadoAnterior: 'disponible',
        estadoNuevo: 'alquilado',
        ubicacion: 'Residencial Los Pinos',
        nota: 'Entrega del alquiler 12.',
        personalId,
        creadoEn: expect.any(Date),
      },
    ])
  })

  it('también funciona sin una transacción externa', async () => {
    const equipoId = await equipoEn('alquilado', 'Residencial Los Pinos')
    const { id: personalId } = await crearPersonal()

    await cambiarEstado(baseDeLaApi(), {
      equipoId,
      estadoNuevo: 'en_mantenimiento',
      ubicacion: 'Bodega',
      nota: null,
      personalId,
    })

    expect(await obtenerEstadosFisicos(baseDeLaApi(), [equipoId])).toEqual(
      new Map([[equipoId, { estadoFisico: 'en_mantenimiento', ubicacionDeclarada: 'Bodega' }]]),
    )
    expect(await historial()).toMatchObject([
      { estadoAnterior: 'alquilado', estadoNuevo: 'en_mantenimiento', nota: null },
    ])
  })

  it('rechaza con 409 una transición que el diagrama no permite, sin cambiar nada', async () => {
    const equipoId = await equipoEn('fuera_de_servicio')
    const { id: personalId } = await crearPersonal()

    await expect(
      cambiarEstado(baseDeLaApi(), {
        equipoId,
        estadoNuevo: 'alquilado',
        ubicacion: 'Residencial Los Pinos',
        nota: null,
        personalId,
      }),
    ).rejects.toMatchObject({
      status: 409,
      codigo: 'TRANSICION_NO_PERMITIDA',
      message: 'Un equipo fuera de servicio no puede pasar a alquilado.',
    })

    expect(await baseDePruebas().select().from(estadosEquipo)).toMatchObject([
      { estadoFisico: 'fuera_de_servicio', ubicacionDeclarada: 'Bodega' },
    ])
    expect(await historial()).toEqual([])
  })

  it('rechaza con 409 quedarse en el mismo estado', async () => {
    const equipoId = await equipoEn('alquilado')
    const { id: personalId } = await crearPersonal()

    await expect(
      cambiarEstado(baseDeLaApi(), {
        equipoId,
        estadoNuevo: 'alquilado',
        ubicacion: 'Otra obra',
        nota: null,
        personalId,
      }),
    ).rejects.toMatchObject({ status: 409, codigo: 'TRANSICION_NO_PERMITIDA' })
  })

  it('no deja nada si la transacción externa se revierte', async () => {
    const equipoId = await equipoEn('disponible')
    const { id: personalId } = await crearPersonal()

    await expect(
      baseDeLaApi().transaction(async (tx) => {
        await cambiarEstado(tx, {
          equipoId,
          estadoNuevo: 'en_mantenimiento',
          ubicacion: 'Taller',
          nota: null,
          personalId,
        })
        throw new Error('Falló la orden.')
      }),
    ).rejects.toThrow('Falló la orden.')

    expect(await baseDePruebas().select().from(estadosEquipo)).toMatchObject([
      { estadoFisico: 'disponible', ubicacionDeclarada: 'Bodega' },
    ])
    expect(await historial()).toEqual([])
  })

  it('responde 404 si el equipo no existe', async () => {
    const { id: personalId } = await crearPersonal()

    await expect(
      cambiarEstado(baseDeLaApi(), {
        equipoId: 999,
        estadoNuevo: 'alquilado',
        ubicacion: 'Obra',
        nota: null,
        personalId,
      }),
    ).rejects.toMatchObject({ status: 404, codigo: 'NO_ENCONTRADO' })
  })

  it('trata un equipo sin estado registrado como disponible en la bodega', async () => {
    const { id: equipoId } = await crearEquipo()
    const { id: personalId } = await crearPersonal()

    await cambiarEstado(baseDeLaApi(), {
      equipoId,
      estadoNuevo: 'alquilado',
      ubicacion: 'Obra',
      nota: null,
      personalId,
    })

    expect(await baseDePruebas().select().from(estadosEquipo)).toMatchObject([
      { equipoId, estadoFisico: 'alquilado', ubicacionDeclarada: 'Obra' },
    ])
    expect(await historial()).toMatchObject([
      { estadoAnterior: 'disponible', estadoNuevo: 'alquilado' },
    ])
  })
})
