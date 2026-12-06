import type { ValoresCliente } from '@equitrak/shared'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import { crearCliente, crearPersonal } from '../../test/datos-de-prueba.ts'
import { sesiones } from '../auth/schema.ts'
import { generarToken, hashDelToken } from '../auth/sesiones.ts'
import { clientes } from './schema.ts'

let cookie: string

/** Sesión vigente de un empleado aprobado: la gestión de clientes no exige ser admin. */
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

function api() {
  const app = crearAppDePrueba()
  return {
    get: (url: string) => request(app).get(url).set('Cookie', cookie),
    post: (url: string, datos: object) => request(app).post(url).set('Cookie', cookie).send(datos),
    put: (url: string, datos: object) => request(app).put(url).set('Cookie', cookie).send(datos),
  }
}

function datosCliente(datos: Partial<ValoresCliente> = {}): ValoresCliente {
  return {
    nombre: 'Constructora Lempira',
    tipo: 'empresa',
    documento: '0801-1990-12345',
    telefono: '9999-0000',
    direccion: 'Colonia Palmira, Tegucigalpa',
    ...datos,
  }
}

const documentoRegistrado = {
  error: {
    codigo: 'DOCUMENTO_REGISTRADO',
    mensaje: 'Revise los campos marcados.',
    campos: { documento: 'Ya existe un cliente con este documento.' },
  },
}

const clienteNoEncontrado = {
  error: { codigo: 'NO_ENCONTRADO', mensaje: 'El cliente no existe.' },
}

describe('rutas de clientes sin sesión', () => {
  it.each([
    ['get', '/api/clientes'],
    ['get', '/api/clientes/1'],
    ['post', '/api/clientes'],
    ['put', '/api/clientes/1'],
    ['put', '/api/clientes/1/activo'],
  ] as const)('%s %s responde 401', async (metodo, url) => {
    const respuesta = await request(crearAppDePrueba())[metodo](url).send({})

    expect(respuesta.status).toBe(401)
    expect(respuesta.body.error.codigo).toBe('NO_AUTENTICADO')
  })
})

describe('POST /api/clientes', () => {
  it('responde 201 con el cliente activo y el teléfono en E.164', async () => {
    const respuesta = await api().post(
      '/api/clientes',
      datosCliente({ nombre: '  Constructora Lempira ', telefono: '9999-0000' }),
    )

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toEqual({
      id: expect.any(Number),
      nombre: 'Constructora Lempira',
      tipo: 'empresa',
      documento: '0801-1990-12345',
      telefono: '+50499990000',
      direccion: 'Colonia Palmira, Tegucigalpa',
      activo: true,
      creadoEn: expect.any(String),
    })
    expect(await baseDePruebas().select().from(clientes)).toMatchObject([
      { id: respuesta.body.id, telefono: '+50499990000', activo: true },
    ])
  })

  it('responde 400 con un error por campo', async () => {
    const respuesta = await api().post(
      '/api/clientes',
      datosCliente({ nombre: '', telefono: '123' }),
    )

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error).toMatchObject({
      codigo: 'VALIDACION',
      campos: {
        nombre: 'Por favor, ingrese el nombre del cliente.',
        telefono: expect.stringContaining('teléfono válido'),
      },
    })
  })

  it('responde 409 con el error en el campo documento si ya está registrado', async () => {
    await crearCliente({ documento: '0801-1990-12345' })

    const respuesta = await api().post(
      '/api/clientes',
      datosCliente({ documento: ' 0801-1990-12345 ' }),
    )

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual(documentoRegistrado)
  })
})

describe('GET /api/clientes', () => {
  it('lista la primera página ordenada por nombre, con el total', async () => {
    await crearCliente({ nombre: 'Carlos Martínez' })
    await crearCliente({ nombre: 'Ana Reyes' })
    await crearCliente({ nombre: 'Bodegas del Norte' })

    const respuesta = await api().get('/api/clientes?limite=2')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ pagina: 1, limite: 2, total: 3 })
    expect(respuesta.body.datos.map(({ nombre }: { nombre: string }) => nombre)).toEqual([
      'Ana Reyes',
      'Bodegas del Norte',
    ])
  })

  it('devuelve la página pedida', async () => {
    await crearCliente({ nombre: 'Carlos Martínez' })
    await crearCliente({ nombre: 'Ana Reyes' })
    await crearCliente({ nombre: 'Bodegas del Norte' })

    const respuesta = await api().get('/api/clientes?pagina=2&limite=2')

    expect(respuesta.body).toMatchObject({ pagina: 2, limite: 2, total: 3 })
    expect(respuesta.body.datos).toMatchObject([{ nombre: 'Carlos Martínez' }])
  })

  it('usa 20 clientes por página si no se indica el límite', async () => {
    const respuesta = await api().get('/api/clientes')

    expect(respuesta.body).toEqual({ datos: [], pagina: 1, limite: 20, total: 0 })
  })

  it.each(['pagina=0', 'pagina=abc', 'limite=0', 'limite=101', 'activo=quizas'])(
    'responde 400 con ?%s',
    async (consulta) => {
      const respuesta = await api().get(`/api/clientes?${consulta}`)

      expect(respuesta.status).toBe(400)
      expect(respuesta.body.error.codigo).toBe('VALIDACION')
    },
  )

  it.each([
    ['el nombre, sin distinguir mayúsculas', 'lempira'],
    ['parte del documento', '1990-123'],
    ['el teléfono escrito con guion', '9876-5432'],
    ['el teléfono en E.164', '+50498765432'],
  ])('busca por %s', async (_caso, busqueda) => {
    await crearCliente({
      nombre: 'Constructora Lempira',
      documento: '0801-1990-12345',
      telefono: '+50498765432',
    })
    await crearCliente({ nombre: 'Ana Reyes', documento: '0501-1985-00001' })

    const respuesta = await api().get(`/api/clientes?busqueda=${encodeURIComponent(busqueda)}`)

    expect(respuesta.body.total).toBe(1)
    expect(respuesta.body.datos).toMatchObject([{ nombre: 'Constructora Lempira' }])
  })

  it('trata % y _ de la búsqueda como texto', async () => {
    await crearCliente({ nombre: 'Ana Reyes' })

    const respuesta = await api().get('/api/clientes?busqueda=%25')

    expect(respuesta.body.total).toBe(0)
  })

  it('filtra por estado con ?activo', async () => {
    await crearCliente({ nombre: 'Ana Reyes' })
    await crearCliente({ nombre: 'Bodegas del Norte', activo: false })

    const activos = await api().get('/api/clientes?activo=true')
    const inactivos = await api().get('/api/clientes?activo=false')

    expect(activos.body.datos).toMatchObject([{ nombre: 'Ana Reyes' }])
    expect(inactivos.body.datos).toMatchObject([{ nombre: 'Bodegas del Norte' }])
  })
})

describe('GET /api/clientes/:id', () => {
  it('devuelve el cliente', async () => {
    const { id } = await crearCliente({ nombre: 'Ana Reyes', tipo: 'persona' })

    const respuesta = await api().get(`/api/clientes/${id}`)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ id, nombre: 'Ana Reyes', tipo: 'persona' })
  })

  it.each(['999', 'abc', '0'])('responde 404 con el id %j', async (id) => {
    const respuesta = await api().get(`/api/clientes/${id}`)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(clienteNoEncontrado)
  })
})

describe('PUT /api/clientes/:id', () => {
  it('guarda los cambios y normaliza el teléfono', async () => {
    const { id } = await crearCliente()

    const respuesta = await api().put(
      `/api/clientes/${id}`,
      datosCliente({ nombre: 'Ana Reyes', tipo: 'persona', telefono: '+1 555 123 4567' }),
    )

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({
      id,
      nombre: 'Ana Reyes',
      tipo: 'persona',
      telefono: '+15551234567',
      activo: true,
    })
  })

  it('permite conservar su propio documento', async () => {
    const { id } = await crearCliente({ documento: '0801-1990-12345' })

    const respuesta = await api().put(`/api/clientes/${id}`, datosCliente())

    expect(respuesta.status).toBe(200)
  })

  it('responde 409 si el documento es de otro cliente', async () => {
    await crearCliente({ documento: '0801-1990-12345' })
    const { id } = await crearCliente({ documento: '0501-1985-00001' })

    const respuesta = await api().put(`/api/clientes/${id}`, datosCliente())

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual(documentoRegistrado)
  })

  it('responde 400 con un error por campo', async () => {
    const { id } = await crearCliente()

    const respuesta = await api().put(`/api/clientes/${id}`, datosCliente({ direccion: ' ' }))

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({
      direccion: 'Por favor, ingrese la dirección del cliente.',
    })
  })

  it('responde 404 si el cliente no existe', async () => {
    const respuesta = await api().put('/api/clientes/999', datosCliente())

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(clienteNoEncontrado)
  })
})

describe('PUT /api/clientes/:id/activo', () => {
  it('marca el cliente como inactivo sin borrarlo', async () => {
    const { id } = await crearCliente()

    const respuesta = await api().put(`/api/clientes/${id}/activo`, { activo: false })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ id, activo: false })
    expect(await baseDePruebas().select().from(clientes)).toMatchObject([{ id, activo: false }])
  })

  it('reactiva un cliente inactivo', async () => {
    const { id } = await crearCliente({ activo: false })

    const respuesta = await api().put(`/api/clientes/${id}/activo`, { activo: true })

    expect(respuesta.body).toMatchObject({ id, activo: true })
  })

  it('responde 400 si falta el estado', async () => {
    const { id } = await crearCliente()

    const respuesta = await api().put(`/api/clientes/${id}/activo`, {})

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({
      activo: 'Indique si el cliente queda activo o inactivo.',
    })
  })

  it('responde 404 si el cliente no existe', async () => {
    const respuesta = await api().put('/api/clientes/999/activo', { activo: false })

    expect(respuesta.status).toBe(404)
  })
})
