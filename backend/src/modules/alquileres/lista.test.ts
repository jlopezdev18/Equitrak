// GET /api/alquileres y GET /api/alquileres/clientes: la lista con su estado y sus filtros.
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import {
  crearAlquiler,
  crearCliente,
  crearLinea,
  crearPersonal,
} from '../../test/datos-de-prueba.ts'
import { sesiones } from '../auth/schema.ts'
import { generarToken, hashDelToken } from '../auth/sesiones.ts'

let cookie: string

/** Sesión de un empleado que no caduca aunque la prueba adelante el reloj. */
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

const entregada = (fechaEntrega: string) => ({ estado: 'entregada', fechaEntrega }) as const

const devuelta = (fechaEntrega: string, fechaDevolucion: string) =>
  ({
    estado: 'devuelta',
    fechaEntrega,
    fechaDevolucion,
    cargoPorRetraso: '0.00',
    devueltaConDanos: false,
  }) as const

/** Alquiler con una línea por cada conjunto de datos, del 1 al 10 de marzo salvo otras fechas. */
async function alquilerCon(
  lineas: NonNullable<Parameters<typeof crearLinea>[0]>[],
  datos: NonNullable<Parameters<typeof crearAlquiler>[0]> = {},
) {
  const alquiler = await crearAlquiler(datos)
  for (const linea of lineas) await crearLinea({ ...linea, alquilerId: alquiler.id })
  return alquiler
}

/** Ids de los alquileres de la respuesta, en orden. */
function ids(respuesta: request.Response): number[] {
  return respuesta.body.datos.map(({ id }: { id: number }) => id)
}

describe('rutas de la lista sin sesión', () => {
  it.each(['/api/alquileres', '/api/alquileres/clientes'])('GET %s responde 401', async (url) => {
    const respuesta = await request(crearAppDePrueba()).get(url)

    expect(respuesta.status).toBe(401)
  })
})

describe('GET /api/alquileres', () => {
  it('responde 200 con cada alquiler, del más reciente al más antiguo, y la paginación', async () => {
    const cliente = await crearCliente({ nombre: 'Constructora Lempira' })
    const primero = await alquilerCon([{}])
    const segundo = await alquilerCon(
      [
        { fechaInicio: '2027-03-05', fechaFin: '2027-03-08', tarifaDiaria: '4500.00' },
        { fechaInicio: '2027-03-01', fechaFin: '2027-03-03', tarifaDiaria: '1800.50' },
      ],
      { clienteId: cliente.id, obra: 'Puente Las Américas' },
    )

    const respuesta = await get('/api/alquileres')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      datos: [
        {
          id: segundo.id,
          clienteId: cliente.id,
          cliente: 'Constructora Lempira',
          obra: 'Puente Las Américas',
          fechaInicio: '2027-03-01',
          fechaFin: '2027-03-08',
          estado: 'reservado',
          vencido: false,
          total: '23401.50',
        },
        expect.objectContaining({ id: primero.id, total: '15000.00' }),
      ],
      pagina: 1,
      limite: 20,
      total: 2,
    })
  })

  it('pagina la lista con ?pagina=&limite=', async () => {
    const alquileres = []
    for (let i = 0; i < 3; i += 1) alquileres.push(await alquilerCon([{}]))

    const respuesta = await get('/api/alquileres?pagina=2&limite=2')

    expect(ids(respuesta)).toEqual([alquileres[0].id])
    expect(respuesta.body).toMatchObject({ pagina: 2, limite: 2, total: 3 })
  })

  describe('estado deducido de las líneas', () => {
    async function alquileresEnCadaEstado() {
      return {
        reservado: await alquilerCon([{}, {}]),
        entregado: await alquilerCon([{ ...entregada('2027-03-01') }, {}]),
        parcial: await alquilerCon([{ ...devuelta('2027-03-01', '2027-03-05') }, {}]),
        devuelto: await alquilerCon([
          { ...devuelta('2027-03-01', '2027-03-10') },
          { ...devuelta('2027-03-01', '2027-03-09') },
        ]),
        cancelado: await alquilerCon([{ estado: 'cancelada' }], {
          canceladoEn: new Date(),
          canceladoPor: (await crearPersonal()).id,
        }),
      }
    }

    it('es reservado sin líneas entregadas, entregado desde la primera entrega y devuelto al volver todas', async () => {
      const { reservado, entregado, parcial, devuelto, cancelado } = await alquileresEnCadaEstado()

      const respuesta = await get('/api/alquileres')

      const estados = Object.fromEntries(
        respuesta.body.datos.map(({ id, estado }: { id: number; estado: string }) => [id, estado]),
      )
      expect(estados).toEqual({
        [reservado.id]: 'reservado',
        [entregado.id]: 'entregado',
        [parcial.id]: 'entregado',
        [devuelto.id]: 'devuelto',
        [cancelado.id]: 'cancelado',
      })
    })

    it.each([
      ['reservado', ['reservado']],
      ['entregado', ['parcial', 'entregado']],
      ['devuelto', ['devuelto']],
      ['cancelado', ['cancelado']],
    ] as const)('?estado=%s muestra solo esos alquileres', async (estado, esperados) => {
      const alquileres = await alquileresEnCadaEstado()

      const respuesta = await get(`/api/alquileres?estado=${estado}`)

      expect(ids(respuesta)).toEqual(esperados.map((nombre) => alquileres[nombre].id))
      expect(respuesta.body.total).toBe(esperados.length)
    })
  })

  describe('vencidos, según el día en America/Tegucigalpa', () => {
    // Las 21:00 del 11 de marzo en Tegucigalpa: en UTC ya es 12 de marzo.
    const instante = '2027-03-12T03:00:00Z'

    async function alquileresParaVencer() {
      return {
        vencido: await alquilerCon([{ ...entregada('2027-03-01'), fechaFin: '2027-03-10' }]),
        terminaHoy: await alquilerCon([{ ...entregada('2027-03-01'), fechaFin: '2027-03-11' }]),
        sinEntregar: await alquilerCon([{ fechaFin: '2027-03-05' }]),
        devuelto: await alquilerCon([
          { ...devuelta('2027-03-01', '2027-03-08'), fechaFin: '2027-03-05' },
        ]),
        conUnaDevuelta: await alquilerCon([
          { ...devuelta('2027-03-01', '2027-03-04'), fechaFin: '2027-03-04' },
          { ...entregada('2027-03-01'), fechaFin: '2027-03-09' },
        ]),
      }
    }

    it('marca vencido el alquiler con una línea entregada cuya fecha de fin ya pasó', async () => {
      const alquileres = await alquileresParaVencer()
      relojEn(instante)

      const respuesta = await get('/api/alquileres')

      const vencidos = respuesta.body.datos
        .filter(({ vencido }: { vencido: boolean }) => vencido)
        .map(({ id }: { id: number }) => id)
      expect(vencidos).toEqual([alquileres.conUnaDevuelta.id, alquileres.vencido.id])
    })

    it('?vencidos=true muestra solo los vencidos; vencido no es un estado aparte', async () => {
      const alquileres = await alquileresParaVencer()
      relojEn(instante)

      const respuesta = await get('/api/alquileres?vencidos=true')

      expect(ids(respuesta)).toEqual([alquileres.conUnaDevuelta.id, alquileres.vencido.id])
      expect(respuesta.body.datos.map(({ estado }: { estado: string }) => estado)).toEqual([
        'entregado',
        'entregado',
      ])
    })

    it('?vencidos=false muestra los que no están vencidos', async () => {
      const alquileres = await alquileresParaVencer()
      relojEn(instante)

      const respuesta = await get('/api/alquileres?vencidos=false')

      expect(ids(respuesta)).toEqual([
        alquileres.devuelto.id,
        alquileres.sinEntregar.id,
        alquileres.terminaHoy.id,
      ])
    })
  })

  it('?cliente= muestra solo los alquileres de ese cliente', async () => {
    const cliente = await crearCliente()
    const suyo = await alquilerCon([{}], { clienteId: cliente.id })
    await alquilerCon([{}])

    const respuesta = await get(`/api/alquileres?cliente=${cliente.id}`)

    expect(ids(respuesta)).toEqual([suyo.id])
  })

  it('?desde=&hasta= muestra los alquileres con alguna línea en esos días', async () => {
    const antes = await alquilerCon([{ fechaInicio: '2027-02-01', fechaFin: '2027-02-28' }])
    const tocaElInicio = await alquilerCon([
      { fechaInicio: '2027-01-01', fechaFin: '2027-01-05' },
      { fechaInicio: '2027-02-25', fechaFin: '2027-03-01' },
    ])
    const dentro = await alquilerCon([{ fechaInicio: '2027-03-05', fechaFin: '2027-03-06' }])
    const tocaElFin = await alquilerCon([{ fechaInicio: '2027-03-10', fechaFin: '2027-03-20' }])
    const despues = await alquilerCon([{ fechaInicio: '2027-03-11', fechaFin: '2027-03-20' }])

    const rango = await get('/api/alquileres?desde=2027-03-01&hasta=2027-03-10')
    const soloDesde = await get('/api/alquileres?desde=2027-03-11')
    const soloHasta = await get('/api/alquileres?hasta=2027-02-28')

    expect(ids(rango)).toEqual([tocaElFin.id, dentro.id, tocaElInicio.id])
    expect(ids(soloDesde)).toEqual([despues.id, tocaElFin.id])
    expect(ids(soloHasta)).toEqual([tocaElInicio.id, antes.id])
  })

  it('combina los filtros', async () => {
    const cliente = await crearCliente()
    const buscado = await alquilerCon([{ ...entregada('2027-03-01') }], { clienteId: cliente.id })
    await alquilerCon([{}], { clienteId: cliente.id })
    await alquilerCon([{ ...entregada('2027-03-01') }])

    const respuesta = await get(
      `/api/alquileres?estado=entregado&cliente=${cliente.id}&desde=2027-03-01&hasta=2027-03-31`,
    )

    expect(ids(respuesta)).toEqual([buscado.id])
  })

  it('responde 400 si la fecha «hasta» es anterior a «desde»', async () => {
    const respuesta = await get('/api/alquileres?desde=2027-03-10&hasta=2027-03-09')

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error).toMatchObject({
      codigo: 'VALIDACION',
      campos: { hasta: 'La fecha «Hasta» no puede ser anterior a «Desde».' },
    })
  })

  it.each([
    'estado=vencido',
    'cliente=abc',
    'vencidos=si',
    'desde=2027-02-30',
    'hasta=10/03/2027',
    'limite=101',
  ])('responde 400 con ?%s', async (consulta) => {
    const respuesta = await get(`/api/alquileres?${consulta}`)

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.codigo).toBe('VALIDACION')
  })
})

describe('GET /api/alquileres/clientes', () => {
  it('ofrece los clientes con algún alquiler, activos o no, ordenados por nombre', async () => {
    const bruno = await crearCliente({ nombre: 'Bruno Mejía' })
    const ana = await crearCliente({ nombre: 'Ana Reyes', activo: false })
    await crearCliente({ nombre: 'Carla Paz' })
    await alquilerCon([{}], { clienteId: bruno.id })
    await alquilerCon([{}], { clienteId: bruno.id })
    await alquilerCon([{}], { clienteId: ana.id })

    const respuesta = await get('/api/alquileres/clientes')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual([
      { id: ana.id, nombre: 'Ana Reyes' },
      { id: bruno.id, nombre: 'Bruno Mejía' },
    ])
  })
})
