import express from 'express'
import request from 'supertest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { manejadorErrores, validar } from './errors.ts'

const contactoSchema = z.object({
  nombre: z.string().min(1, 'Ingrese el nombre.'),
  telefono: z.string().min(7, 'Debe tener al menos 7 caracteres.'),
})

function crearAppDePrueba() {
  const app = express()
  app.use(express.json())
  app.post('/contactos', (req, res) => {
    res.status(201).json(validar(contactoSchema, req.body))
  })
  app.get('/falla', () => {
    throw new Error('detalle interno de la base de datos')
  })
  app.use(manejadorErrores)
  return app
}

describe('manejadorErrores', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('devuelve 400 con codigo VALIDACION y el mensaje de cada campo inválido', async () => {
    const respuesta = await request(crearAppDePrueba())
      .post('/contactos')
      .send({ nombre: 'Ana', telefono: '123' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'VALIDACION',
        mensaje: 'Revise los campos marcados.',
        campos: { telefono: 'Debe tener al menos 7 caracteres.' },
      },
    })
  })

  it('deja pasar los datos válidos', async () => {
    const respuesta = await request(crearAppDePrueba())
      .post('/contactos')
      .send({ nombre: 'Ana', telefono: '9999-9999' })

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toEqual({ nombre: 'Ana', telefono: '9999-9999' })
  })

  it('devuelve 400 con el formato común si el JSON está mal formado', async () => {
    const respuesta = await request(crearAppDePrueba())
      .post('/contactos')
      .set('Content-Type', 'application/json')
      .send('{"nombre":')

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual({
      error: { codigo: 'SOLICITUD_INVALIDA', mensaje: 'La solicitud no es válida.' },
    })
  })

  it('devuelve 500 con el formato común sin filtrar el detalle ni la traza', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const respuesta = await request(crearAppDePrueba()).get('/falla')

    expect(respuesta.status).toBe(500)
    expect(respuesta.body).toEqual({
      error: { codigo: 'INTERNO', mensaje: 'Ocurrió un error inesperado.' },
    })
    expect(respuesta.text).not.toContain('detalle interno')
    expect(respuesta.text).not.toContain('errors.test.ts')
  })
})
