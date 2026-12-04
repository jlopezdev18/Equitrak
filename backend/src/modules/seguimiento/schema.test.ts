import { describe, expect, it } from 'vitest'
import { baseDePruebas } from '../../test/base-de-pruebas.ts'
import { crearEquipo, crearPersonal, errorDeBase } from '../../test/datos-de-prueba.ts'
import { estadosEquipo, historialEstado } from './schema.ts'

describe('tabla estados_equipo', () => {
  it('guarda un solo estado actual por equipo', async () => {
    const { id: equipoId } = await crearEquipo()
    const estado = { equipoId, estadoFisico: 'disponible', ubicacionDeclarada: 'Bodega' } as const
    await baseDePruebas().insert(estadosEquipo).values(estado)

    expect(await errorDeBase(baseDePruebas().insert(estadosEquipo).values(estado))).toEqual({
      codigo: '23505',
      restriccion: 'estados_equipo_pkey',
    })
  })

  it('rechaza un equipo que no existe', async () => {
    const escritura = baseDePruebas()
      .insert(estadosEquipo)
      .values({ equipoId: 999, estadoFisico: 'disponible', ubicacionDeclarada: 'Bodega' })

    expect(await errorDeBase(escritura)).toMatchObject({ codigo: '23503' })
  })
})

describe('tabla historial_estado', () => {
  it('registra el alta sin estado anterior, con su responsable', async () => {
    const { id: equipoId } = await crearEquipo()
    const { id: personalId } = await crearPersonal()

    const [fila] = await baseDePruebas()
      .insert(historialEstado)
      .values({ equipoId, estadoNuevo: 'disponible', ubicacion: 'Bodega', personalId })
      .returning()

    expect(fila).toMatchObject({ estadoAnterior: null, estadoNuevo: 'disponible', nota: null })
  })

  it('rechaza un responsable que no existe', async () => {
    const { id: equipoId } = await crearEquipo()
    const escritura = baseDePruebas()
      .insert(historialEstado)
      .values({ equipoId, estadoNuevo: 'disponible', ubicacion: 'Bodega', personalId: 999 })

    expect(await errorDeBase(escritura)).toMatchObject({ codigo: '23503' })
  })
})
