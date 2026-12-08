// Tasa de ISV configurable (JOS-53, ADR 0012): el admin la cambia y cada
// factura guarda la tasa con que se emitió.
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import { crearTasaIsv } from '../../test/datos-de-prueba.ts'
import { iniciarSesion } from './testing.ts'

function vigente(cookie: string) {
  return request(crearAppDePrueba()).get('/api/tasas-isv/vigente').set('Cookie', cookie)
}

function fijar(cookie: string, datos: unknown) {
  return request(crearAppDePrueba())
    .post('/api/tasas-isv')
    .set('Cookie', cookie)
    .send(datos as object)
}

describe('/api/tasas-isv sin sesión', () => {
  it.each([
    ['GET', () => request(crearAppDePrueba()).get('/api/tasas-isv/vigente')],
    ['POST', () => request(crearAppDePrueba()).post('/api/tasas-isv').send({ porcentaje: '18' })],
  ])('%s responde 401', async (_metodo, peticion) => {
    const respuesta = await peticion()

    expect(respuesta.status).toBe(401)
  })
})

describe('GET /api/tasas-isv/vigente', () => {
  it('sin tasas fijadas, responde el 15 % por defecto', async () => {
    const { cookie } = await iniciarSesion()

    const respuesta = await vigente(cookie)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({ tasa: '0.1500', registradaEn: null, registradaPor: null })
  })

  it('responde la última tasa fijada, con su fecha y quién la fijó', async () => {
    const { cookie, personalId } = await iniciarSesion('admin')
    await crearTasaIsv({ tasa: '0.1800', registradaPor: personalId })
    const ultima = await crearTasaIsv({ tasa: '0.1200', registradaPor: personalId })

    const respuesta = await vigente(cookie)

    expect(respuesta.body).toEqual({
      tasa: '0.1200',
      registradaEn: ultima.creadoEn.toISOString(),
      registradaPor: 'Luis Mejía',
    })
  })
})

describe('POST /api/tasas-isv', () => {
  it('el admin fija una tasa nueva a partir del porcentaje: responde 201 y pasa a ser la vigente', async () => {
    const { cookie } = await iniciarSesion('admin')

    const respuesta = await fijar(cookie, { porcentaje: '18' })

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toMatchObject({ tasa: '0.1800', registradaPor: 'Luis Mejía' })
    expect((await vigente(cookie)).body).toEqual(respuesta.body)
  })

  it('responde 403 a un empleado, sin cambiar la tasa', async () => {
    const { cookie } = await iniciarSesion('empleado')

    const respuesta = await fijar(cookie, { porcentaje: '18' })

    expect(respuesta.status).toBe(403)
    expect(respuesta.body.error.codigo).toBe('ACCESO_DENEGADO')
    expect((await vigente(cookie)).body.tasa).toBe('0.1500')
  })

  it('responde 400 con el error junto al porcentaje, sin cambiar la tasa', async () => {
    const { cookie } = await iniciarSesion('admin')

    const respuesta = await fijar(cookie, { porcentaje: '120' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error).toMatchObject({
      codigo: 'VALIDACION',
      campos: {
        porcentaje: 'Ingrese un porcentaje de 0 a 100, con hasta 2 decimales (ej. 15).',
      },
    })
    expect((await vigente(cookie)).body.tasa).toBe('0.1500')
  })
})
