// Reporte de utilización por equipo y por categoría (JOS-61): GET
// /api/reportes/utilizacion, solo para el admin.
import { hoyEnTegucigalpa, sumarDias } from '@equitrak/shared'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import {
  crearCategoria,
  crearEquipo,
  crearLinea,
  crearPersonal,
} from '../../test/datos-de-prueba.ts'
import { sesiones } from '../auth/schema.ts'
import { generarToken, hashDelToken } from '../auth/sesiones.ts'
import { estadosEquipo } from '../seguimiento/schema.ts'

/** Día que queda a `n` días de hoy en Tegucigalpa, para que las pruebas no caduquen. */
function dia(n: number): string {
  return sumarDias(hoyEnTegucigalpa(), n)
}

/** Mediodía en Tegucigalpa (UTC-6) de ese día: el instante del alta de un equipo. */
function mediodia(fecha: string): Date {
  return new Date(`${fecha}T18:00:00Z`)
}

/** Los últimos 30 días, hoy incluido. */
const ultimos30 = () => ({ desde: dia(-29), hasta: dia(0) })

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

function consultar(consulta: Record<string, string>) {
  return request(crearAppDePrueba())
    .get('/api/reportes/utilizacion')
    .query(consulta)
    .set('Cookie', cookie)
}

/** Equipo dado de alta hace 60 días, salvo que se indique otro instante. */
function equipo(datos: Parameters<typeof crearEquipo>[0] = {}) {
  return crearEquipo({ creadoEn: mediodia(dia(-60)), ...datos })
}

/** Línea devuelta: el equipo salió el día `entrega` y volvió el día `devolucion`. */
function lineaDevuelta(equipoId: number, entrega: string, devolucion: string) {
  return crearLinea({
    equipoId,
    estado: 'devuelta',
    fechaInicio: entrega,
    fechaFin: devolucion,
    fechaEntrega: entrega,
    fechaDevolucion: devolucion,
    cargoPorRetraso: '0.00',
    devueltaConDanos: false,
  })
}

async function enEstado(
  equipoId: number,
  estadoFisico: (typeof estadosEquipo.$inferInsert)['estadoFisico'],
) {
  await baseDePruebas()
    .insert(estadosEquipo)
    .values({ equipoId, estadoFisico, ubicacionDeclarada: 'Bodega' })
}

describe('GET /api/reportes/utilizacion: acceso', () => {
  it('responde 401 sin sesión', async () => {
    const respuesta = await request(crearAppDePrueba())
      .get('/api/reportes/utilizacion')
      .query(ultimos30())

    expect(respuesta.status).toBe(401)
  })

  it('responde 403 a un empleado', async () => {
    cookie = await sesionDe('empleado')

    const respuesta = await consultar(ultimos30())

    expect(respuesta.status).toBe(403)
    expect(respuesta.body.error.codigo).toBe('ACCESO_DENEGADO')
  })
})

describe('GET /api/reportes/utilizacion: validación', () => {
  it.each([
    [
      'sin fechas',
      {},
      {
        desde: 'Indique la fecha de inicio como AAAA-MM-DD.',
        hasta: 'Indique la fecha de fin como AAAA-MM-DD.',
      },
    ],
    [
      'con un día que no existe',
      { desde: '2026-02-30', hasta: '2026-03-01' },
      { desde: 'Indique la fecha de inicio como AAAA-MM-DD.' },
    ],
    [
      'con el fin antes del inicio',
      { desde: dia(-1), hasta: dia(-2) },
      { hasta: 'La fecha de fin no puede ser anterior a la de inicio.' },
    ],
    [
      'con el fin después de hoy',
      { desde: dia(0), hasta: dia(1) },
      { hasta: 'La fecha de fin no puede ser posterior a hoy.' },
    ],
    [
      'con una agrupación que no existe',
      { ...ultimos30(), agrupar: 'cliente' },
      { agrupar: 'Agrupe por equipo o por categoría.' },
    ],
  ])('responde 400 %s', async (_caso, consulta, campos) => {
    const respuesta = await consultar(consulta)

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error).toMatchObject({ codigo: 'VALIDACION', campos })
  })
})

describe('GET /api/reportes/utilizacion?agrupar=equipo', () => {
  it('un equipo alquilado 15 de 30 días muestra 50 %', async () => {
    const excavadoras = await crearCategoria({ nombre: 'Excavadoras' })
    const excavadora = await equipo({
      categoriaId: excavadoras.id,
      codigoInterno: 'EXC-001',
      nombre: 'Excavadora CAT 320',
    })
    await lineaDevuelta(excavadora.id, dia(-29), dia(-15))

    const respuesta = await consultar({ ...ultimos30(), agrupar: 'equipo' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      ...ultimos30(),
      agrupar: 'equipo',
      datos: [
        {
          id: excavadora.id,
          codigoInterno: 'EXC-001',
          nombre: 'Excavadora CAT 320',
          categoria: 'Excavadoras',
          diasAlquilados: 15,
          diasPosibles: 30,
          utilizacion: 50,
        },
      ],
    })
  })

  it('agrupa por equipo si no se indica', async () => {
    const respuesta = await consultar(ultimos30())

    expect(respuesta.body).toEqual({ ...ultimos30(), agrupar: 'equipo', datos: [] })
  })

  it('no cuenta los días de líneas reservadas ni canceladas', async () => {
    const { id } = await equipo()
    await crearLinea({ equipoId: id, fechaInicio: dia(-20), fechaFin: dia(-11) })
    await crearLinea({
      equipoId: id,
      estado: 'cancelada',
      fechaInicio: dia(-10),
      fechaFin: dia(-5),
    })

    const { body } = await consultar(ultimos30())

    expect(body.datos).toEqual([
      expect.objectContaining({ id, diasAlquilados: 0, diasPosibles: 30, utilizacion: 0 }),
    ])
  })

  it('de un alquiler que empieza antes del rango solo cuenta los días dentro del rango', async () => {
    const { id } = await equipo()
    await lineaDevuelta(id, dia(-40), dia(-25))

    const { body } = await consultar(ultimos30())

    expect(body.datos).toEqual([
      expect.objectContaining({ id, diasAlquilados: 5, diasPosibles: 30, utilizacion: 16.7 }),
    ])
  })

  it('cuenta hasta hoy un equipo que sigue fuera', async () => {
    const { id } = await equipo()
    await crearLinea({
      equipoId: id,
      estado: 'entregada',
      fechaInicio: dia(-9),
      fechaFin: dia(-3),
      fechaEntrega: dia(-9),
    })

    const { body } = await consultar(ultimos30())

    expect(body.datos).toEqual([
      expect.objectContaining({ id, diasAlquilados: 10, diasPosibles: 30, utilizacion: 33.3 }),
    ])
  })

  it('cuenta los días posibles de un equipo dado de alta en el rango desde su alta', async () => {
    const nuevo = await equipo({ creadoEn: mediodia(dia(-9)) })
    await equipo({ creadoEn: mediodia(dia(-1)) })
    await lineaDevuelta(nuevo.id, dia(-9), dia(-5))

    const { body } = await consultar({ desde: dia(-29), hasta: dia(-2) })

    expect(body.datos).toEqual([
      expect.objectContaining({
        id: nuevo.id,
        diasAlquilados: 5,
        diasPosibles: 8,
        utilizacion: 62.5,
      }),
    ])
  })

  it('excluye los equipos fuera de servicio y cuenta los que están en mantenimiento', async () => {
    const enTaller = await equipo({ codigoInterno: 'EXC-001' })
    const deBaja = await equipo({ codigoInterno: 'EXC-002' })
    await enEstado(enTaller.id, 'en_mantenimiento')
    await enEstado(deBaja.id, 'fuera_de_servicio')
    await lineaDevuelta(deBaja.id, dia(-20), dia(-10))

    const { body } = await consultar(ultimos30())

    expect(body.datos.map(({ id }: { id: number }) => id)).toEqual([enTaller.id])
  })

  it('ordena de la mayor utilización a la menor y, a la par, por código interno', async () => {
    const poco = await equipo({ codigoInterno: 'COM-001' })
    const mucho = await equipo({ codigoInterno: 'EXC-002' })
    // Sin días alquilados: empatan en 0 %. GEN-002 se da de alta antes que GEN-001.
    await equipo({ codigoInterno: 'GEN-002' })
    await equipo({ codigoInterno: 'GEN-001' })
    await lineaDevuelta(poco.id, dia(-29), dia(-28))
    await lineaDevuelta(mucho.id, dia(-29), dia(-5))

    const { body } = await consultar(ultimos30())

    expect(body.datos.map(({ codigoInterno }: { codigoInterno: string }) => codigoInterno)).toEqual(
      ['EXC-002', 'COM-001', 'GEN-001', 'GEN-002'],
    )
  })
})

describe('GET /api/reportes/utilizacion?agrupar=categoria', () => {
  it('es la suma de días alquilados entre la suma de días posibles de sus equipos', async () => {
    const excavadoras = await crearCategoria({ nombre: 'Excavadoras' })
    const compactadoras = await crearCategoria({ nombre: 'Compactadoras' })
    await crearCategoria({ nombre: 'Grúas' })
    // 15 de 30 días (50 %) y 10 de 10 días (100 %): la categoría tiene 25 de 40 (62.5 %),
    // no el promedio de los porcentajes (75 %).
    const veterana = await equipo({ categoriaId: excavadoras.id })
    const nueva = await equipo({ categoriaId: excavadoras.id, creadoEn: mediodia(dia(-9)) })
    await equipo({ categoriaId: compactadoras.id })
    await lineaDevuelta(veterana.id, dia(-29), dia(-15))
    await lineaDevuelta(nueva.id, dia(-9), dia(0))

    const respuesta = await consultar({ ...ultimos30(), agrupar: 'categoria' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      ...ultimos30(),
      agrupar: 'categoria',
      datos: [
        {
          id: excavadoras.id,
          nombre: 'Excavadoras',
          equipos: 2,
          diasAlquilados: 25,
          diasPosibles: 40,
          utilizacion: 62.5,
        },
        {
          id: compactadoras.id,
          nombre: 'Compactadoras',
          equipos: 1,
          diasAlquilados: 0,
          diasPosibles: 30,
          utilizacion: 0,
        },
      ],
    })
  })

  it('no cuenta en su categoría los equipos fuera de servicio', async () => {
    const excavadoras = await crearCategoria({ nombre: 'Excavadoras' })
    const activo = await equipo({ categoriaId: excavadoras.id })
    const deBaja = await equipo({ categoriaId: excavadoras.id })
    await enEstado(deBaja.id, 'fuera_de_servicio')
    await lineaDevuelta(activo.id, dia(-29), dia(-15))

    const { body } = await consultar({ ...ultimos30(), agrupar: 'categoria' })

    expect(body.datos).toEqual([
      expect.objectContaining({
        equipos: 1,
        diasAlquilados: 15,
        diasPosibles: 30,
        utilizacion: 50,
      }),
    ])
  })
})
