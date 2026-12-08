// GET /api/dashboard: equipos por estado, vencidos y el trabajo de hoy y mañana.
import { estadosMostrados, type EstadoFisico } from '@equitrak/shared'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import {
  crearAlquiler,
  crearCliente,
  crearEquipo,
  crearLinea,
  crearPersonal,
} from '../../test/datos-de-prueba.ts'
import { sesiones } from '../auth/schema.ts'
import { generarToken, hashDelToken } from '../auth/sesiones.ts'
import { estadosEquipo } from '../seguimiento/schema.ts'

let cookie: string

/** Sesión de un empleado que no caduca aunque la prueba fije el reloj. */
beforeEach(async () => {
  const { id } = await crearPersonal({ estadoCuenta: 'aprobada', rol: 'empleado' })
  const token = generarToken()
  await baseDePruebas()
    .insert(sesiones)
    .values({
      id: hashDelToken(token),
      personalId: id,
      expiraEn: new Date('2100-01-01T00:00:00Z'),
      recordarme: false,
    })
  cookie = `equitrak_sesion=${token}`
})

afterEach(() => {
  vi.useRealTimers()
})

function get(url: string) {
  return request(crearAppDePrueba()).get(url).set('Cookie', cookie)
}

/** Fija el reloj en ese instante; solo `Date`, para no detener las conexiones. */
function relojEn(instante: string) {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(instante) })
}

// Las 21:00 del 11 de marzo en Tegucigalpa: en UTC ya es 12 de marzo.
const instante = '2027-03-12T03:00:00Z'
const hoy = '2027-03-11'
const manana = '2027-03-12'

/** Equipo con su estado físico registrado en la bodega, como lo deja seguimiento. */
async function equipoEn(estadoFisico: EstadoFisico, datos: Parameters<typeof crearEquipo>[0] = {}) {
  const equipo = await crearEquipo(datos)
  await baseDePruebas()
    .insert(estadosEquipo)
    .values({ equipoId: equipo.id, estadoFisico, ubicacionDeclarada: 'Bodega' })
  return equipo
}

const entregada = (fechaInicio: string, fechaFin: string) =>
  ({ estado: 'entregada', fechaInicio, fechaFin, fechaEntrega: fechaInicio }) as const

/** Línea de un alquiler nuevo de ese cliente y esa obra, con un equipo propio. */
async function lineaDe(
  { cliente, obra, codigoInterno, equipo }: Record<string, string>,
  datos: NonNullable<Parameters<typeof crearLinea>[0]>,
) {
  const { id: clienteId } = await crearCliente({ nombre: cliente })
  const alquiler = await crearAlquiler({ clienteId, obra })
  const { id: equipoId } = await crearEquipo({ codigoInterno, nombre: equipo })
  const linea = await crearLinea({ ...datos, alquilerId: alquiler.id, equipoId })
  return { id: linea.id, alquilerId: alquiler.id, cliente, codigoInterno, equipo, obra }
}

describe('GET /api/dashboard', () => {
  it('responde 401 sin sesión', async () => {
    const respuesta = await request(crearAppDePrueba()).get('/api/dashboard')

    expect(respuesta.status).toBe(401)
    expect(respuesta.body.error.codigo).toBe('NO_AUTENTICADO')
  })

  it('sin datos, responde cada estado en cero y las listas vacías', async () => {
    relojEn(instante)

    const respuesta = await get('/api/dashboard')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      equiposPorEstado: {
        disponible: 0,
        reservado: 0,
        alquilado: 0,
        en_mantenimiento: 0,
        fuera_de_servicio: 0,
      },
      vencidos: [],
      hoy: { fecha: hoy, entregas: [], devoluciones: [] },
      manana: { fecha: manana, entregas: [], devoluciones: [] },
    })
  })

  it('cuenta los equipos por estado mostrado, igual que la lista de equipos filtrada', async () => {
    await equipoEn('disponible')
    await equipoEn('disponible')
    const reservado = await equipoEn('disponible')
    await crearLinea({ equipoId: reservado.id, fechaInicio: '2099-03-01', fechaFin: '2099-03-05' })
    await equipoEn('alquilado')
    await equipoEn('en_mantenimiento')
    await equipoEn('en_mantenimiento')
    await equipoEn('fuera_de_servicio')

    const respuesta = await get('/api/dashboard')

    expect(respuesta.body.equiposPorEstado).toEqual({
      disponible: 2,
      reservado: 1,
      alquilado: 1,
      en_mantenimiento: 2,
      fuera_de_servicio: 1,
    })
    for (const estado of estadosMostrados) {
      const lista = await get(`/api/equipos?estado=${estado}`)
      expect(lista.body.total).toBe(respuesta.body.equiposPorEstado[estado])
    }
  })

  it('lista los vencidos según el día en Tegucigalpa, del más atrasado al menos', async () => {
    const unDia = await lineaDe(
      { cliente: 'Ana Reyes', obra: 'Casa Reyes', codigoInterno: 'COM-001', equipo: 'Rodo' },
      entregada('2027-03-01', '2027-03-10'),
    )
    const diezDias = await lineaDe(
      {
        cliente: 'Constructora Lempira',
        obra: 'Residencial Los Pinos',
        codigoInterno: 'EXC-001',
        equipo: 'Excavadora CAT 320',
      },
      entregada('2027-02-20', '2027-03-01'),
    )
    // Termina hoy en Tegucigalpa, aunque en UTC ya sea mañana: aún no está vencida.
    await lineaDe(
      { cliente: 'Luis Mejía', obra: 'Bodega Mejía', codigoInterno: 'GEN-001', equipo: 'Planta' },
      entregada('2027-03-01', hoy),
    )
    relojEn(instante)

    const respuesta = await get('/api/dashboard')

    expect(respuesta.body.vencidos).toEqual([
      { ...diezDias, fechaFin: '2027-03-01', diasDeAtraso: 10 },
      { ...unDia, fechaFin: '2027-03-10', diasDeAtraso: 1 },
    ])
  })

  it('separa las entregas y devoluciones previstas para hoy y mañana en Tegucigalpa', async () => {
    const datos = (codigoInterno: string) => ({
      cliente: 'Constructora Lempira',
      obra: `Obra ${codigoInterno}`,
      codigoInterno,
      equipo: 'Excavadora CAT 320',
    })
    const entregaHoy = await lineaDe(datos('EXC-001'), { fechaInicio: hoy, fechaFin: '2027-03-20' })
    const entregaManana = await lineaDe(datos('EXC-002'), {
      fechaInicio: manana,
      fechaFin: '2027-03-20',
    })
    const devolucionHoy = await lineaDe(datos('EXC-003'), entregada('2027-03-01', hoy))
    const devolucionManana = await lineaDe(datos('EXC-004'), entregada('2027-03-01', manana))
    // Fuera de hoy y mañana, o canceladas: no aparecen.
    await lineaDe(datos('EXC-005'), { fechaInicio: '2027-03-13', fechaFin: '2027-03-20' })
    await lineaDe(datos('EXC-006'), entregada('2027-03-01', '2027-03-13'))
    await lineaDe(datos('EXC-007'), { estado: 'cancelada', fechaInicio: hoy, fechaFin: hoy })
    relojEn(instante)

    const respuesta = await get('/api/dashboard')

    expect(respuesta.body.hoy).toEqual({
      fecha: hoy,
      entregas: [entregaHoy],
      devoluciones: [devolucionHoy],
    })
    expect(respuesta.body.manana).toEqual({
      fecha: manana,
      entregas: [entregaManana],
      devoluciones: [devolucionManana],
    })
  })
})
