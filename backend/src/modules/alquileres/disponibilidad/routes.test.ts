import { hoyEnTegucigalpa, sumarDias, type EstadoFisico } from '@equitrak/shared'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../../test/base-de-pruebas.ts'
import { crearEquipo, crearLinea, crearPersonal } from '../../../test/datos-de-prueba.ts'
import { sesiones } from '../../auth/schema.ts'
import { generarToken, hashDelToken } from '../../auth/sesiones.ts'
import { estadosEquipo } from '../../seguimiento/schema.ts'

/** Día que queda a `n` días de hoy en Tegucigalpa, para que las pruebas no caduquen. */
function dia(n: number): string {
  return sumarDias(hoyEnTegucigalpa(), n)
}

let cookie: string

/** Sesión vigente de un empleado aprobado: consultar la disponibilidad no exige ser admin. */
beforeEach(async () => {
  const { id } = await crearPersonal({ estadoCuenta: 'aprobada', rol: 'empleado' })
  const token = generarToken()
  await baseDePruebas()
    .insert(sesiones)
    .values({
      id: hashDelToken(token),
      personalId: id,
      expiraEn: new Date(Date.now() + 60_000),
      recordarme: false,
    })
  cookie = `equitrak_sesion=${token}`
})

function disponibles(consulta: string) {
  return request(crearAppDePrueba())
    .get(`/api/equipos/disponibles${consulta}`)
    .set('Cookie', cookie)
}

async function equipoEnEstado(
  estadoFisico: EstadoFisico,
  datos: Parameters<typeof crearEquipo>[0] = {},
) {
  const equipo = await crearEquipo(datos)
  await baseDePruebas()
    .insert(estadosEquipo)
    .values({ equipoId: equipo.id, estadoFisico, ubicacionDeclarada: 'Bodega' })
  return equipo
}

describe('GET /api/equipos/disponibles', () => {
  it('responde 401 sin sesión', async () => {
    const respuesta = await request(crearAppDePrueba()).get(
      `/api/equipos/disponibles?desde=${dia(1)}&hasta=${dia(2)}`,
    )

    expect(respuesta.status).toBe(401)
    expect(respuesta.body.error.codigo).toBe('NO_AUTENTICADO')
  })

  it('devuelve los equipos libres en el rango, sin los ocupados ni los fuera de servicio', async () => {
    const libre = await equipoEnEstado('disponible', {
      codigoInterno: 'EXC-001',
      nombre: 'Excavadora CAT 320',
      tarifaDiaria: '4500',
    })
    const reservado = await equipoEnEstado('disponible', { codigoInterno: 'EXC-002' })
    const alquilado = await equipoEnEstado('alquilado', { codigoInterno: 'EXC-003' })
    await equipoEnEstado('fuera_de_servicio', { codigoInterno: 'EXC-004' })
    await crearLinea({ equipoId: reservado.id, fechaInicio: dia(4), fechaFin: dia(6) })
    await crearLinea({
      equipoId: alquilado.id,
      estado: 'entregada',
      fechaInicio: dia(0),
      fechaFin: dia(3),
      fechaEntrega: dia(0),
    })

    const respuesta = await disponibles(`?desde=${dia(3)}&hasta=${dia(4)}`)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual([
      {
        id: libre.id,
        codigoInterno: 'EXC-001',
        nombre: 'Excavadora CAT 320',
        tarifaDiaria: '4500.00',
      },
    ])
  })

  it('un equipo ocupado en otras fechas sí está libre en el rango', async () => {
    const equipo = await equipoEnEstado('disponible')
    await crearLinea({ equipoId: equipo.id, fechaInicio: dia(4), fechaFin: dia(6) })

    const respuesta = await disponibles(`?desde=${dia(7)}&hasta=${dia(7)}`)

    expect(respuesta.body).toEqual([expect.objectContaining({ id: equipo.id })])
  })

  it.each([
    [
      'sin fechas',
      '',
      {
        desde: 'Indique la fecha de inicio como AAAA-MM-DD.',
        hasta: 'Indique la fecha de fin como AAAA-MM-DD.',
      },
    ],
    [
      'con una fecha que no existe',
      '?desde=2027-02-30&hasta=2027-03-01',
      { desde: 'Indique la fecha de inicio como AAAA-MM-DD.' },
    ],
    [
      'con la fecha de fin anterior a la de inicio',
      '?desde=2027-03-02&hasta=2027-03-01',
      { hasta: 'La fecha de fin no puede ser anterior a la de inicio.' },
    ],
  ])('responde 400 %s', async (_caso, consulta, campos) => {
    const respuesta = await disponibles(consulta)

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error).toEqual({
      codigo: 'VALIDACION',
      mensaje: 'Revise los campos marcados.',
      campos,
    })
  })
})
