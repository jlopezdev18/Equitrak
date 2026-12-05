import express from 'express'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { manejadorErrores } from '../../shared/errors.ts'
import { baseDeLaApi, baseDePruebas } from '../../test/base-de-pruebas.ts'
import { crearPersonal } from '../../test/datos-de-prueba.ts'
import { cuentaActual, requiereSesion } from './middleware.ts'
import { sesiones } from './schema.ts'
import { generarToken, hashDelToken } from './sesiones.ts'

/** App con una ruta protegida que devuelve la cuenta que dejó el middleware. */
function crearAppProtegida() {
  const app = express()
  app.get('/privada', requiereSesion(baseDeLaApi()), (_req, res) => {
    res.json(cuentaActual(res))
  })
  app.use(manejadorErrores)
  return app
}

/** Guarda una sesión vigente de la cuenta y devuelve el token de su cookie. */
async function crearSesion(personalId: number): Promise<string> {
  const token = generarToken()
  await baseDePruebas()
    .insert(sesiones)
    .values({
      id: hashDelToken(token),
      personalId,
      expiraEn: new Date(Date.now() + 60_000),
      recordarme: false,
    })
  return token
}

describe('requiereSesion', () => {
  it('deja pasar la petición con la cuenta de la sesión', async () => {
    const { id } = await crearPersonal({ estadoCuenta: 'aprobada', rol: 'admin' })
    const token = await crearSesion(id)

    const respuesta = await request(crearAppProtegida())
      .get('/privada')
      .set('Cookie', `equitrak_sesion=${token}`)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ id, rol: 'admin' })
    expect(respuesta.body).not.toHaveProperty('hashContrasena')
  })

  it('responde 401 sin sesión y no ejecuta la ruta', async () => {
    const respuesta = await request(crearAppProtegida()).get('/privada')

    expect(respuesta.status).toBe(401)
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_AUTENTICADO', mensaje: 'Inicie sesión para continuar.' },
    })
  })
})
