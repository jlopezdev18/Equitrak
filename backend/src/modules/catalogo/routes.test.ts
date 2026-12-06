import { asc } from 'drizzle-orm'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import { crearCategoria, crearEquipo, crearPersonal } from '../../test/datos-de-prueba.ts'
import { sesiones } from '../auth/schema.ts'
import { generarToken, hashDelToken } from '../auth/sesiones.ts'
import { categorias } from './schema.ts'

type Rol = 'admin' | 'empleado'

/** Cookie de una sesión vigente de una cuenta aprobada con el rol dado. */
async function cookieDe(rol: Rol): Promise<string> {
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

/** Peticiones a /api/categorias con la sesión del rol dado, o sin sesión. */
async function api(rol?: Rol) {
  const app = request(crearAppDePrueba())
  const cookie = rol ? await cookieDe(rol) : undefined
  const conSesion = <T extends request.Test>(peticion: T) =>
    cookie ? peticion.set('Cookie', cookie) : peticion

  return {
    listar: () => conSesion(app.get('/api/categorias')),
    crear: (datos: object) => conSesion(app.post('/api/categorias').send(datos)),
    renombrar: (id: number | string, datos: object) =>
      conSesion(app.patch(`/api/categorias/${id}`).send(datos)),
    eliminar: (id: number | string) => conSesion(app.delete(`/api/categorias/${id}`)),
  }
}

function nombresGuardados() {
  return baseDePruebas()
    .select({ nombre: categorias.nombre })
    .from(categorias)
    .orderBy(asc(categorias.id))
}

const accesoDenegado = {
  error: { codigo: 'ACCESO_DENEGADO', mensaje: 'No tiene permiso para realizar esta acción.' },
}

const nombreRepetido = {
  error: {
    codigo: 'CATEGORIA_REPETIDA',
    mensaje: 'Revise los campos marcados.',
    campos: { nombre: 'Ya existe una categoría con este nombre.' },
  },
}

const noEncontrada = {
  error: { codigo: 'NO_ENCONTRADO', mensaje: 'La categoría no existe.' },
}

describe('GET /api/categorias', () => {
  it('responde 401 sin sesión', async () => {
    const respuesta = await (await api()).listar()

    expect(respuesta.status).toBe(401)
  })

  it('lista las categorías por nombre, con cuántos equipos tiene cada una, a un empleado', async () => {
    const compactadoras = await crearCategoria({ nombre: 'compactadoras' })
    const excavadoras = await crearCategoria({ nombre: 'Excavadoras' })
    const andamios = await crearCategoria({ nombre: 'Andamios' })
    await crearEquipo({ categoriaId: excavadoras.id })
    await crearEquipo({ categoriaId: excavadoras.id })

    const respuesta = await (await api('empleado')).listar()

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual([
      { id: andamios.id, nombre: 'Andamios', equipos: 0 },
      { id: compactadoras.id, nombre: 'compactadoras', equipos: 0 },
      { id: excavadoras.id, nombre: 'Excavadoras', equipos: 2 },
    ])
  })
})

describe('POST /api/categorias', () => {
  it('el admin crea una categoría y se guarda sin los espacios externos', async () => {
    const respuesta = await (await api('admin')).crear({ nombre: '  Excavadoras ' })

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toEqual({ id: expect.any(Number), nombre: 'Excavadoras', equipos: 0 })
    expect(await nombresGuardados()).toEqual([{ nombre: 'Excavadoras' }])
  })

  it('responde 400 con el error junto al campo si el nombre está vacío', async () => {
    const respuesta = await (await api('admin')).crear({ nombre: '  ' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'VALIDACION',
        mensaje: 'Revise los campos marcados.',
        campos: { nombre: 'Por favor, ingrese el nombre de la categoría.' },
      },
    })
  })

  it('responde 409 si el nombre ya existe, sin distinguir mayúsculas', async () => {
    await crearCategoria({ nombre: 'Excavadoras' })

    const respuesta = await (await api('admin')).crear({ nombre: 'EXCAVADORAS ' })

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual(nombreRepetido)
  })

  it('responde 403 a un empleado y no crea la categoría', async () => {
    const respuesta = await (await api('empleado')).crear({ nombre: 'Excavadoras' })

    expect(respuesta.status).toBe(403)
    expect(respuesta.body).toEqual(accesoDenegado)
    expect(await nombresGuardados()).toEqual([])
  })

  it('responde 401 sin sesión', async () => {
    const respuesta = await (await api()).crear({ nombre: 'Excavadoras' })

    expect(respuesta.status).toBe(401)
  })
})

describe('PATCH /api/categorias/:id', () => {
  it('el admin renombra una categoría y recibe sus datos', async () => {
    const { id } = await crearCategoria({ nombre: 'Excavadora' })
    await crearEquipo({ categoriaId: id })

    const respuesta = await (await api('admin')).renombrar(id, { nombre: ' Excavadoras ' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({ id, nombre: 'Excavadoras', equipos: 1 })
    expect(await nombresGuardados()).toEqual([{ nombre: 'Excavadoras' }])
  })

  it('permite cambiar solo las mayúsculas de su propio nombre', async () => {
    const { id } = await crearCategoria({ nombre: 'excavadoras' })

    const respuesta = await (await api('admin')).renombrar(id, { nombre: 'Excavadoras' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ nombre: 'Excavadoras' })
  })

  it('responde 409 si otra categoría ya tiene el nombre', async () => {
    await crearCategoria({ nombre: 'Excavadoras' })
    const { id } = await crearCategoria({ nombre: 'Compactadoras' })

    const respuesta = await (await api('admin')).renombrar(id, { nombre: 'excavadoras' })

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual(nombreRepetido)
    expect(await nombresGuardados()).toEqual([
      { nombre: 'Excavadoras' },
      { nombre: 'Compactadoras' },
    ])
  })

  it('responde 400 si el nombre está vacío', async () => {
    const { id } = await crearCategoria()

    const respuesta = await (await api('admin')).renombrar(id, { nombre: '' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({
      nombre: 'Por favor, ingrese el nombre de la categoría.',
    })
  })

  it.each([999, 'abc'])('responde 404 si la categoría %j no existe', async (id) => {
    const respuesta = await (await api('admin')).renombrar(id, { nombre: 'Excavadoras' })

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(noEncontrada)
  })

  it('responde 403 a un empleado y no la renombra', async () => {
    const { id } = await crearCategoria({ nombre: 'Excavadoras' })

    const respuesta = await (await api('empleado')).renombrar(id, { nombre: 'Grúas' })

    expect(respuesta.status).toBe(403)
    expect(respuesta.body).toEqual(accesoDenegado)
    expect(await nombresGuardados()).toEqual([{ nombre: 'Excavadoras' }])
  })
})

describe('DELETE /api/categorias/:id', () => {
  it('el admin elimina una categoría sin equipos', async () => {
    const { id } = await crearCategoria()

    const respuesta = await (await api('admin')).eliminar(id)

    expect(respuesta.status).toBe(204)
    expect(await nombresGuardados()).toEqual([])
  })

  it('responde 409 si la categoría tiene equipos y la conserva', async () => {
    const { categoriaId } = await crearEquipo()

    const respuesta = await (await api('admin')).eliminar(categoriaId)

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'CATEGORIA_CON_EQUIPOS',
        mensaje: 'No se puede eliminar una categoría que tiene equipos.',
      },
    })
    expect(await nombresGuardados()).toHaveLength(1)
  })

  it.each([999, 'abc'])('responde 404 si la categoría %j no existe', async (id) => {
    const respuesta = await (await api('admin')).eliminar(id)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(noEncontrada)
  })

  it('responde 403 a un empleado y no la elimina', async () => {
    const { id } = await crearCategoria()

    const respuesta = await (await api('empleado')).eliminar(id)

    expect(respuesta.status).toBe(403)
    expect(await nombresGuardados()).toHaveLength(1)
  })
})
