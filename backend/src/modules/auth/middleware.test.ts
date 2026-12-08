import express from 'express'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { manejadorErrores } from '../../shared/errors.ts'
import { baseDeLaApi, baseDePruebas } from '../../test/base-de-pruebas.ts'
import { crearPersonal } from '../../test/datos-de-prueba.ts'
import { cuentaActual, requiereRol, requiereSesion } from './middleware.ts'
import { sesiones } from './schema.ts'
import { generarToken, hashDelToken } from './sesiones.ts'

/** App con una ruta protegida que devuelve la cuenta que dejó el middleware. */
function crearAppProtegida() {
  const app = express()
  app.get('/privada', requiereSesion(baseDeLaApi()), (_req, res) => {
    res.json(cuentaActual(res))
  })
  app.get(
    '/cambio-de-contrasena',
    requiereSesion(baseDeLaApi(), { permitirContrasenaTemporal: true }),
    (_req, res) => {
      res.json(cuentaActual(res))
    },
  )
  app.get('/solo-admin', requiereSesion(baseDeLaApi()), requiereRol('admin'), (_req, res) => {
    res.json({ ok: true })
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

describe('requiereSesion con una contraseña temporal', () => {
  function pedir(ruta: string, token: string) {
    return request(crearAppProtegida()).get(ruta).set('Cookie', `equitrak_sesion=${token}`)
  }

  it('responde 403 en las rutas normales hasta que se cambie la contraseña', async () => {
    const { id } = await crearPersonal({ estadoCuenta: 'aprobada', debeCambiarContrasena: true })

    const respuesta = await pedir('/privada', await crearSesion(id))

    expect(respuesta.status).toBe(403)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'CONTRASENA_TEMPORAL',
        mensaje: 'Debe cambiar su contraseña temporal antes de continuar.',
      },
    })
  })

  it('deja pasar a las rutas que lo permiten, con la cuenta marcada', async () => {
    const { id } = await crearPersonal({ estadoCuenta: 'aprobada', debeCambiarContrasena: true })

    const respuesta = await pedir('/cambio-de-contrasena', await crearSesion(id))

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ id, debeCambiarContrasena: true })
  })

  it('no afecta a una cuenta sin contraseña temporal', async () => {
    const { id } = await crearPersonal({ estadoCuenta: 'aprobada' })

    const respuesta = await pedir('/privada', await crearSesion(id))

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ id, debeCambiarContrasena: false })
  })
})

describe('requiereRol', () => {
  function pedirSoloAdmin(token?: string) {
    const peticion = request(crearAppProtegida()).get('/solo-admin')
    return token === undefined ? peticion : peticion.set('Cookie', `equitrak_sesion=${token}`)
  }

  it('deja pasar a una cuenta con el rol pedido', async () => {
    const { id } = await crearPersonal({ estadoCuenta: 'aprobada', rol: 'admin' })

    const respuesta = await pedirSoloAdmin(await crearSesion(id))

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({ ok: true })
  })

  it('responde 403 si el rol no alcanza', async () => {
    const { id } = await crearPersonal({ estadoCuenta: 'aprobada', rol: 'empleado' })

    const respuesta = await pedirSoloAdmin(await crearSesion(id))

    expect(respuesta.status).toBe(403)
    expect(respuesta.body).toEqual({
      error: { codigo: 'ACCESO_DENEGADO', mensaje: 'No tiene permiso para realizar esta acción.' },
    })
  })

  it('sin sesión responde 401 antes de comprobar el rol', async () => {
    const respuesta = await pedirSoloAdmin()

    expect(respuesta.status).toBe(401)
  })
})
