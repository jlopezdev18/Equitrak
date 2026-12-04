import { describe, expect, it } from 'vitest'
import { crearOrden, crearPersonal, errorDeBase } from '../../test/datos-de-prueba.ts'

describe('tabla ordenes_mantenimiento', () => {
  it('abre la orden sin cierre ni coste', async () => {
    expect(await crearOrden()).toMatchObject({ fechaCierre: null, cerradaPor: null, costo: null })
  })

  it('admite una sola orden abierta por equipo', async () => {
    const { equipoId } = await crearOrden()

    expect(await errorDeBase(crearOrden({ equipoId, tipo: 'preventiva' }))).toEqual({
      codigo: '23505',
      restriccion: 'ordenes_una_abierta_por_equipo',
    })
  })

  it('permite abrir otra orden cuando la anterior está cerrada', async () => {
    const { id: cerradaPor } = await crearPersonal()
    const { equipoId } = await crearOrden({
      fechaCierre: '2027-03-15',
      cerradaPor,
      costo: '2500.00',
    })

    expect(await crearOrden({ equipoId })).toMatchObject({ equipoId, fechaCierre: null })
  })

  it.each([
    [
      'un cierre sin autor',
      { fechaCierre: '2027-03-15', costo: '0.00' },
      'ordenes_cierre_completo',
    ],
    ['un coste negativo', { costo: '-1.00' }, 'ordenes_costo_no_negativo'],
  ] as const)('rechaza %s', async (_caso, datos, restriccion) => {
    expect(await errorDeBase(crearOrden(datos))).toEqual({ codigo: '23514', restriccion })
  })

  it('rechaza un cierre sin coste', async () => {
    const { id: cerradaPor } = await crearPersonal()

    expect(await errorDeBase(crearOrden({ fechaCierre: '2027-03-15', cerradaPor }))).toEqual({
      codigo: '23514',
      restriccion: 'ordenes_cierre_completo',
    })
  })

  it('permite anotar el coste mientras la orden está abierta', async () => {
    expect(await crearOrden({ costo: '1200.00' })).toMatchObject({ costo: '1200.00' })
  })

  it('rechaza un cierre anterior a la apertura', async () => {
    const { id: cerradaPor } = await crearPersonal()
    const escritura = crearOrden({ fechaCierre: '2027-03-11', cerradaPor, costo: '0.00' })

    expect(await errorDeBase(escritura)).toEqual({
      codigo: '23514',
      restriccion: 'ordenes_cierre_posterior',
    })
  })
})
