import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { crearApp } from './app.ts'

describe('API de Equitrak', () => {
  it('responde 200 en GET /api/salud', async () => {
    const respuesta = await request(crearApp()).get('/api/salud')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({ estado: 'ok' })
  })

  it('responde 404 para una ruta inexistente', async () => {
    const respuesta = await request(crearApp()).get('/ruta-inexistente')

    expect(respuesta.status).toBe(404)
  })
})
