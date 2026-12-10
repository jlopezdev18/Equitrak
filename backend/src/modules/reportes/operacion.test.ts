// Reportes de ingresos, alquileres vencidos y equipos en mantenimiento (JOS-62):
// GET /api/reportes/ingresos, /vencidos y /mantenimiento, solo para el admin.
import { hoyEnTegucigalpa, sumarDias } from '@equitrak/shared'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import {
  crearAlquiler,
  crearCliente,
  crearEquipo,
  crearFactura,
  crearLinea,
  crearOrden,
  crearPersonal,
} from '../../test/datos-de-prueba.ts'
import { sesiones } from '../auth/schema.ts'
import { generarToken, hashDelToken } from '../auth/sesiones.ts'
import { agregarPago } from '../facturacion/testing.ts'
import { estadosEquipo } from '../seguimiento/schema.ts'

const hoy = hoyEnTegucigalpa()
const mesActual = hoy.slice(0, 7)

/** Día que queda a `n` días de hoy en Tegucigalpa, para que las pruebas no caduquen. */
function dia(n: number): string {
  return sumarDias(hoy, n)
}

/** Cookie de una sesión vigente con ese rol. */
async function sesionDe(rol: 'admin' | 'empleado'): Promise<string> {
  const { id: personalId } = await crearPersonal({ estadoCuenta: 'aprobada', rol })
  const token = generarToken()
  await baseDePruebas()
    .insert(sesiones)
    .values({
      id: hashDelToken(token),
      personalId,
      expiraEn: new Date(Date.now() + 60_000),
      recordarme: false,
    })
  return `equitrak_sesion=${token}`
}

let cookie: string

beforeEach(async () => {
  cookie = await sesionDe('admin')
})

function get(url: string, consulta: Record<string, string> = {}) {
  return request(crearAppDePrueba()).get(url).query(consulta).set('Cookie', cookie)
}

describe.each([
  ['/api/reportes/ingresos', { desde: '2027-01', hasta: '2027-03' }],
  ['/api/reportes/vencidos', {}],
  ['/api/reportes/mantenimiento', { desde: '2027-01', hasta: '2027-03' }],
])('GET %s: acceso', (url, consulta) => {
  it('responde 401 sin sesión', async () => {
    const respuesta = await request(crearAppDePrueba()).get(url).query(consulta)

    expect(respuesta.status).toBe(401)
  })

  it('responde 403 a un empleado', async () => {
    cookie = await sesionDe('empleado')

    const respuesta = await get(url, consulta)

    expect(respuesta.status).toBe(403)
    expect(respuesta.body.error.codigo).toBe('ACCESO_DENEGADO')
  })
})

describe.each(['/api/reportes/ingresos', '/api/reportes/mantenimiento'])(
  'GET %s: validación',
  (url) => {
    it.each([
      [
        'sin meses',
        {},
        {
          desde: 'Indique el mes de inicio como AAAA-MM.',
          hasta: 'Indique el mes de fin como AAAA-MM.',
        },
      ],
      [
        'con el fin antes del inicio',
        { desde: '2027-03', hasta: '2027-02' },
        { hasta: 'El mes de fin no puede ser anterior al de inicio.' },
      ],
      [
        'con el fin después del mes actual',
        { desde: mesActual, hasta: '9999-12' },
        { hasta: 'El mes de fin no puede ser posterior al actual.' },
      ],
    ])('responde 400 %s', async (_caso, consulta, campos) => {
      const respuesta = await get(url, consulta)

      expect(respuesta.status).toBe(400)
      expect(respuesta.body.error).toMatchObject({ codigo: 'VALIDACION', campos })
    })
  },
)

describe('GET /api/reportes/ingresos', () => {
  it('la suma de un mes coincide con la de sus facturas no anuladas', async () => {
    const pagada = await crearFactura({ fechaEmision: '2026-11-03' })
    await crearFactura({
      fechaEmision: '2026-11-20',
      subtotal: '2000.00',
      isv: '300.00',
      total: '2300.00',
    })
    await agregarPago({ facturaId: pagada.id, monto: '11500.00' })

    const respuesta = await get('/api/reportes/ingresos', { desde: '2026-10', hasta: '2026-11' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      desde: '2026-10',
      hasta: '2026-11',
      meses: [
        {
          mes: '2026-10',
          facturas: 0,
          facturado: '0.00',
          isv: '0.00',
          cobrado: '0.00',
          saldo: '0.00',
        },
        {
          mes: '2026-11',
          facturas: 2,
          facturado: '13800.00',
          isv: '1800.00',
          cobrado: '11500.00',
          saldo: '2300.00',
        },
      ],
      totales: {
        facturas: 2,
        facturado: '13800.00',
        isv: '1800.00',
        cobrado: '11500.00',
        saldo: '2300.00',
      },
    })
  })

  it('una factura anulada no cuenta en los ingresos', async () => {
    await crearFactura({ fechaEmision: '2026-11-03' })
    const deBaja = await crearFactura({ fechaEmision: '2026-11-04' })

    const antes = await get('/api/reportes/ingresos', { desde: '2026-11', hasta: '2026-11' })
    await request(crearAppDePrueba())
      .post(`/api/facturas/${deBaja.id}/anulacion`)
      .set('Cookie', cookie)
      .send({ motivo: 'Emitida al cliente equivocado' })
      .expect(200)
    const despues = await get('/api/reportes/ingresos', { desde: '2026-11', hasta: '2026-11' })

    expect(antes.body.totales).toMatchObject({ facturas: 2, facturado: '23000.00' })
    expect(despues.body.totales).toMatchObject({ facturas: 1, facturado: '11500.00' })
  })
})

describe('GET /api/reportes/vencidos', () => {
  it('da cada línea vencida con el cliente, su teléfono, el equipo, la obra y los días de atraso', async () => {
    const cliente = await crearCliente({ nombre: 'Constructora Lempira', telefono: '+50499990000' })
    const alquiler = await crearAlquiler({ clienteId: cliente.id, obra: 'Puente El Chile' })
    const equipo = await crearEquipo({ codigoInterno: 'EXC-001', nombre: 'Excavadora CAT 320' })
    const linea = await crearLinea({
      alquilerId: alquiler.id,
      equipoId: equipo.id,
      estado: 'entregada',
      fechaInicio: dia(-10),
      fechaFin: dia(-3),
      fechaEntrega: dia(-10),
    })

    const respuesta = await get('/api/reportes/vencidos')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      hoy,
      datos: [
        {
          id: linea.id,
          alquilerId: alquiler.id,
          cliente: 'Constructora Lempira',
          telefono: '+50499990000',
          codigoInterno: 'EXC-001',
          equipo: 'Excavadora CAT 320',
          obra: 'Puente El Chile',
          fechaFin: dia(-3),
          diasDeAtraso: 3,
        },
      ],
    })
  })

  it('coincide con el filtro «Vencidos» de la lista de alquileres', async () => {
    const entregada = { estado: 'entregada' as const, fechaEntrega: dia(-10) }
    // Vencidas: dos líneas del mismo alquiler y una de otro.
    const conDos = await crearAlquiler()
    await crearLinea({
      ...entregada,
      alquilerId: conDos.id,
      fechaInicio: dia(-10),
      fechaFin: dia(-1),
    })
    await crearLinea({
      ...entregada,
      alquilerId: conDos.id,
      fechaInicio: dia(-10),
      fechaFin: dia(-5),
    })
    await crearLinea({ ...entregada, fechaInicio: dia(-10), fechaFin: dia(-2) })
    // No vencidas: termina hoy, ya devuelta y aún reservada.
    await crearLinea({ ...entregada, fechaInicio: dia(-10), fechaFin: dia(0) })
    await crearLinea({
      ...entregada,
      estado: 'devuelta',
      fechaInicio: dia(-10),
      fechaFin: dia(-4),
      fechaDevolucion: dia(-2),
      cargoPorRetraso: '0.00',
      devueltaConDanos: false,
    })
    await crearLinea({ fechaInicio: dia(-3), fechaFin: dia(-1) })

    const reporte = await get('/api/reportes/vencidos')
    const lista = await get('/api/alquileres', { vencidos: 'true', limite: '100' })

    const delReporte = new Set(
      reporte.body.datos.map(({ alquilerId }: { alquilerId: number }) => alquilerId),
    )
    const deLaLista = new Set(lista.body.datos.map(({ id }: { id: number }) => id))
    expect(reporte.body.datos).toHaveLength(3)
    expect(delReporte).toEqual(deLaLista)
    expect(
      reporte.body.datos.map(({ diasDeAtraso }: { diasDeAtraso: number }) => diasDeAtraso),
    ).toEqual([5, 2, 1])
  })
})

describe('GET /api/reportes/mantenimiento', () => {
  async function enTaller(codigoInterno: string, fechaApertura: string) {
    const equipo = await crearEquipo({ codigoInterno, nombre: `Equipo ${codigoInterno}` })
    await baseDePruebas().insert(estadosEquipo).values({
      equipoId: equipo.id,
      estadoFisico: 'en_mantenimiento',
      ubicacionDeclarada: 'Taller',
    })
    const orden = await crearOrden({ equipoId: equipo.id, fechaApertura, tipo: 'preventiva' })
    return { equipo, orden }
  }

  it('da los equipos con una orden abierta y el coste de las cerradas por mes', async () => {
    const { equipo, orden } = await enTaller('GEN-001', dia(-4))
    const { id: cerradaPor } = await crearPersonal()
    await crearOrden({
      fechaApertura: '2026-10-01',
      fechaCierre: '2026-10-05',
      costo: '1250.50',
      cerradaPor,
    })

    const respuesta = await get('/api/reportes/mantenimiento', {
      desde: '2026-09',
      hasta: '2026-10',
    })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      desde: '2026-09',
      hasta: '2026-10',
      hoy,
      enMantenimiento: [
        {
          ordenId: orden.id,
          equipoId: equipo.id,
          codigoInterno: 'GEN-001',
          equipo: 'Equipo GEN-001',
          tipo: 'preventiva',
          fechaApertura: dia(-4),
          diasEnMantenimiento: 4,
        },
      ],
      costePorMes: [
        { mes: '2026-09', ordenes: 0, coste: '0.00' },
        { mes: '2026-10', ordenes: 1, coste: '1250.50' },
      ],
      costeTotal: '1250.50',
    })
  })

  it('cerrar una orden quita el equipo del reporte y suma su coste en el mes actual', async () => {
    const { orden } = await enTaller('EXC-001', dia(-2))
    await enTaller('COM-001', dia(-1))
    const consulta = { desde: mesActual, hasta: mesActual }

    const antes = await get('/api/reportes/mantenimiento', consulta)
    await request(crearAppDePrueba())
      .post(`/api/ordenes-mantenimiento/${orden.id}/cierre`)
      .set('Cookie', cookie)
      .send({ costo: '2500' })
      .expect(200)
    const despues = await get('/api/reportes/mantenimiento', consulta)

    const codigos = (body: { enMantenimiento: { codigoInterno: string }[] }) =>
      body.enMantenimiento.map(({ codigoInterno }) => codigoInterno)
    expect(codigos(antes.body)).toEqual(['EXC-001', 'COM-001'])
    expect(codigos(despues.body)).toEqual(['COM-001'])
    expect(despues.body.costeTotal).toBe('2500.00')
  })
})
