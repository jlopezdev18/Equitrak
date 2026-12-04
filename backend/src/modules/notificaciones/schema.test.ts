import { describe, expect, it } from 'vitest'
import { baseDePruebas } from '../../test/base-de-pruebas.ts'
import { crearLinea, errorDeBase } from '../../test/datos-de-prueba.ts'
import { notificacionesEnviadas } from './schema.ts'

describe('tabla notificaciones_enviadas', () => {
  it('registra un recordatorio y un aviso de vencimiento de la misma línea', async () => {
    const { id: lineaAlquilerId } = await crearLinea()

    const filas = await baseDePruebas()
      .insert(notificacionesEnviadas)
      .values([
        { lineaAlquilerId, tipo: 'recordatorio' },
        { lineaAlquilerId, tipo: 'aviso_vencimiento' },
      ])
      .returning()

    expect(filas).toHaveLength(2)
  })

  it('rechaza el mismo tipo dos veces para una línea', async () => {
    const { id: lineaAlquilerId } = await crearLinea()
    const notificacion = { lineaAlquilerId, tipo: 'aviso_vencimiento' } as const
    await baseDePruebas().insert(notificacionesEnviadas).values(notificacion)

    const repetida = baseDePruebas().insert(notificacionesEnviadas).values(notificacion)

    expect(await errorDeBase(repetida)).toEqual({
      codigo: '23505',
      restriccion: 'notificaciones_enviadas_linea_tipo_unique',
    })
  })

  it('con ON CONFLICT DO NOTHING, una repetición no devuelve fila (ADR 0009)', async () => {
    const { id: lineaAlquilerId } = await crearLinea()
    const notificacion = { lineaAlquilerId, tipo: 'recordatorio' } as const
    await baseDePruebas().insert(notificacionesEnviadas).values(notificacion)

    const repetida = await baseDePruebas()
      .insert(notificacionesEnviadas)
      .values(notificacion)
      .onConflictDoNothing()
      .returning()

    expect(repetida).toEqual([])
  })
})
