// Estado mostrado de los equipos (ADR 0008), calculado con las reservas guardadas.
import { hoyEnTegucigalpa, sumarDias, type EstadoFisico } from '@equitrak/shared'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { baseDeLaApi, baseDePruebas } from '../../../test/base-de-pruebas.ts'
import { crearEquipo, crearLinea } from '../../../test/datos-de-prueba.ts'
import { estadosEquipo } from '../../seguimiento/schema.ts'
import { lineasAlquiler } from '../schema.ts'
import { equiposConEstadoMostrado, equiposDisponibles, estadosMostrados } from './service.ts'

/** Día que queda a `n` días de hoy en Tegucigalpa, para que las pruebas no caduquen. */
function dia(n: number): string {
  return sumarDias(hoyEnTegucigalpa(), n)
}

async function equipoEnEstado(
  estadoFisico: EstadoFisico,
  datos: Parameters<typeof crearEquipo>[0] = {},
): Promise<number> {
  const { id } = await crearEquipo(datos)
  await baseDePruebas()
    .insert(estadosEquipo)
    .values({ equipoId: id, estadoFisico, ubicacionDeclarada: 'Bodega' })
  return id
}

/** Estado mostrado de un solo equipo, con el estado físico que le da seguimiento. */
async function estadoDe(equipoId: number, estadoFisico: EstadoFisico = 'disponible') {
  const estados = await estadosMostrados(baseDeLaApi(), new Map([[equipoId, estadoFisico]]))
  return estados.get(equipoId)
}

describe('estadosMostrados', () => {
  it('muestra reservado un equipo disponible con una reserva futura', async () => {
    const equipoId = await equipoEnEstado('disponible')
    await crearLinea({ equipoId, fechaInicio: dia(7), fechaFin: dia(9) })

    expect(await estadoDe(equipoId)).toBe('reservado')
  })

  it('muestra alquilado un equipo alquilado ahora y reservado la semana siguiente', async () => {
    const equipoId = await equipoEnEstado('alquilado')
    await crearLinea({
      equipoId,
      estado: 'entregada',
      fechaInicio: dia(-2),
      fechaFin: dia(3),
      fechaEntrega: dia(-2),
    })
    await crearLinea({ equipoId, fechaInicio: dia(7), fechaFin: dia(9) })

    expect(await estadoDe(equipoId, 'alquilado')).toBe('alquilado')
  })

  it('vuelve a mostrar disponible el equipo cuando se cancela su última reserva', async () => {
    const equipoId = await equipoEnEstado('disponible')
    const primera = await crearLinea({ equipoId, fechaInicio: dia(2), fechaFin: dia(3) })
    const ultima = await crearLinea({ equipoId, fechaInicio: dia(7), fechaFin: dia(9) })

    await baseDePruebas()
      .update(lineasAlquiler)
      .set({ estado: 'cancelada' })
      .where(eq(lineasAlquiler.id, primera.id))
    expect(await estadoDe(equipoId)).toBe('reservado')

    await baseDePruebas()
      .update(lineasAlquiler)
      .set({ estado: 'cancelada' })
      .where(eq(lineasAlquiler.id, ultima.id))
    expect(await estadoDe(equipoId)).toBe('disponible')
  })

  it.each([
    ['reservado', 'empezó y aún no se entrega', dia(-2), dia(2)],
    ['reservado', 'termina hoy sin entregarse', dia(-2), dia(0)],
    ['reservado', 'empieza hoy', dia(0), dia(1)],
    ['disponible', 'terminó ayer sin entregarse', dia(-3), dia(-1)],
  ] as const)('se muestra %s si su línea reservada %s', async (estado, _caso, inicio, fin) => {
    const equipoId = await equipoEnEstado('disponible')
    await crearLinea({ equipoId, fechaInicio: inicio, fechaFin: fin })

    expect(await estadoDe(equipoId)).toBe(estado)
  })

  it('una línea devuelta no cuenta como reserva', async () => {
    const equipoId = await equipoEnEstado('disponible')
    await crearLinea({
      equipoId,
      estado: 'devuelta',
      fechaInicio: dia(-1),
      fechaFin: dia(5),
      fechaEntrega: dia(-1),
      fechaDevolucion: dia(0),
      cargoPorRetraso: '0.00',
      devueltaConDanos: false,
    })

    expect(await estadoDe(equipoId)).toBe('disponible')
  })

  it.each(['en_mantenimiento', 'fuera_de_servicio'] as const)(
    'muestra %s aunque el equipo tenga una reserva futura',
    async (estadoFisico) => {
      const equipoId = await equipoEnEstado(estadoFisico)
      await crearLinea({ equipoId, fechaInicio: dia(7), fechaFin: dia(9) })

      expect(await estadoDe(equipoId, estadoFisico)).toBe(estadoFisico)
    },
  )

  it('devuelve el estado de cada equipo pedido, sin mezclar sus reservas', async () => {
    const reservado = await equipoEnEstado('disponible')
    const libre = await equipoEnEstado('disponible')
    const alquilado = await equipoEnEstado('alquilado')
    await crearLinea({ equipoId: reservado, fechaInicio: dia(1), fechaFin: dia(1) })

    const estados = await estadosMostrados(
      baseDeLaApi(),
      new Map<number, EstadoFisico>([
        [reservado, 'disponible'],
        [libre, 'disponible'],
        [alquilado, 'alquilado'],
      ]),
    )

    expect(estados).toEqual(
      new Map([
        [reservado, 'reservado'],
        [libre, 'disponible'],
        [alquilado, 'alquilado'],
      ]),
    )
  })

  it('devuelve un mapa vacío si no se pide ningún equipo', async () => {
    expect(await estadosMostrados(baseDeLaApi(), new Map())).toEqual(new Map())
  })
})

describe('equiposConEstadoMostrado', () => {
  it('separa los equipos disponibles de los reservados y respeta los demás estados', async () => {
    const reservado = await equipoEnEstado('disponible')
    const libre = await equipoEnEstado('disponible')
    const alquilado = await equipoEnEstado('alquilado')
    const deBaja = await equipoEnEstado('fuera_de_servicio')
    await crearLinea({ equipoId: reservado, fechaInicio: dia(4), fechaFin: dia(6) })
    await crearLinea({ equipoId: alquilado, fechaInicio: dia(4), fechaFin: dia(6) })
    await crearLinea({ equipoId: deBaja, fechaInicio: dia(8), fechaFin: dia(9) })

    const db = baseDeLaApi()
    expect(await equiposConEstadoMostrado(db, 'reservado')).toEqual([reservado])
    expect(await equiposConEstadoMostrado(db, 'disponible')).toEqual([libre])
    expect(await equiposConEstadoMostrado(db, 'alquilado')).toEqual([alquilado])
    expect(await equiposConEstadoMostrado(db, 'fuera_de_servicio')).toEqual([deBaja])
    expect(await equiposConEstadoMostrado(db, 'en_mantenimiento')).toEqual([])
  })
})

describe('equiposDisponibles', () => {
  /** Ids de los equipos libres del día 10 al 12 a partir de hoy, de menor a mayor. */
  async function libres(): Promise<number[]> {
    const equipos = await equiposDisponibles(baseDeLaApi(), { desde: dia(10), hasta: dia(12) })
    return equipos.map(({ id }) => id).toSorted((a, b) => a - b)
  }

  it('devuelve los equipos libres ordenados por código interno, con su tarifa diaria', async () => {
    const segundo = await equipoEnEstado('disponible', {
      codigoInterno: 'EXC-002',
      nombre: 'Excavadora CAT 320',
      tarifaDiaria: '4500',
    })
    const primero = await equipoEnEstado('disponible', {
      codigoInterno: 'COM-001',
      nombre: 'Rodo compactador',
      tarifaDiaria: '1800.5',
    })

    expect(await equiposDisponibles(baseDeLaApi(), { desde: dia(10), hasta: dia(12) })).toEqual([
      {
        id: primero,
        codigoInterno: 'COM-001',
        nombre: 'Rodo compactador',
        tarifaDiaria: '1800.50',
      },
      {
        id: segundo,
        codigoInterno: 'EXC-002',
        nombre: 'Excavadora CAT 320',
        tarifaDiaria: '4500.00',
      },
    ])
  })

  it('excluye los equipos con una línea reservada o entregada que se solapa', async () => {
    const reservado = await equipoEnEstado('disponible')
    const entregado = await equipoEnEstado('alquilado')
    const libre = await equipoEnEstado('disponible')
    await crearLinea({ equipoId: reservado, fechaInicio: dia(11), fechaFin: dia(11) })
    await crearLinea({
      equipoId: entregado,
      estado: 'entregada',
      fechaInicio: dia(0),
      fechaFin: dia(10),
      fechaEntrega: dia(0),
    })

    expect(await libres()).toEqual([libre])
  })

  it('cuenta los dos días del rango: choca con una línea que termina el primero o empieza el último', async () => {
    const terminaElPrimero = await equipoEnEstado('disponible')
    const empiezaElUltimo = await equipoEnEstado('disponible')
    const terminaAntes = await equipoEnEstado('disponible')
    const empiezaDespues = await equipoEnEstado('disponible')
    await crearLinea({ equipoId: terminaElPrimero, fechaInicio: dia(8), fechaFin: dia(10) })
    await crearLinea({ equipoId: empiezaElUltimo, fechaInicio: dia(12), fechaFin: dia(14) })
    await crearLinea({ equipoId: terminaAntes, fechaInicio: dia(7), fechaFin: dia(9) })
    await crearLinea({ equipoId: empiezaDespues, fechaInicio: dia(13), fechaFin: dia(15) })

    expect(await libres()).toEqual([terminaAntes, empiezaDespues])
  })

  it('no cuenta las líneas canceladas ni las devueltas', async () => {
    const cancelado = await equipoEnEstado('disponible')
    const devuelto = await equipoEnEstado('disponible')
    await crearLinea({
      equipoId: cancelado,
      estado: 'cancelada',
      fechaInicio: dia(10),
      fechaFin: dia(12),
    })
    await crearLinea({
      equipoId: devuelto,
      estado: 'devuelta',
      fechaInicio: dia(10),
      fechaFin: dia(12),
      fechaEntrega: dia(10),
      fechaDevolucion: dia(11),
      cargoPorRetraso: '0.00',
      devueltaConDanos: false,
    })

    expect(await libres()).toEqual([cancelado, devuelto])
  })

  it('excluye los equipos fuera de servicio, pero no los alquilados o en mantenimiento ahora', async () => {
    await equipoEnEstado('fuera_de_servicio')
    const alquilado = await equipoEnEstado('alquilado')
    const enMantenimiento = await equipoEnEstado('en_mantenimiento')

    expect(await libres()).toEqual([alquilado, enMantenimiento])
  })
})
