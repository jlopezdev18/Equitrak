import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { crearAppDePrueba } from './test/base-de-pruebas.ts'

describe('API de Equitrak', () => {
  it('responde 200 en GET /api/salud tras consultar la base de datos', async () => {
    const respuesta = await request(crearAppDePrueba()).get('/api/salud')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({ estado: 'ok' })
  })

  it('responde 404 para una ruta inexistente', async () => {
    const respuesta = await request(crearAppDePrueba()).get('/ruta-inexistente')

    expect(respuesta.status).toBe(404)
  })

  it('responde 404 con el formato de error común para una ruta inexistente bajo /api', async () => {
    const respuesta = await request(crearAppDePrueba()).post('/api/no-existe')

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_ENCONTRADO', mensaje: 'El recurso solicitado no existe.' },
    })
  })
})
