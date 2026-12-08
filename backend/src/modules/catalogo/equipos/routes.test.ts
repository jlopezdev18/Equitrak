import { hoyEnTegucigalpa, sumarDias, type ValoresEquipo } from '@equitrak/shared'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../../test/base-de-pruebas.ts'
import {
  crearCategoria,
  crearEquipo,
  crearLinea,
  crearPersonal,
} from '../../../test/datos-de-prueba.ts'
import { sesiones } from '../../auth/schema.ts'
import { generarToken, hashDelToken } from '../../auth/sesiones.ts'
import { estadosEquipo, historialEstado } from '../../seguimiento/schema.ts'
import { equipos } from '../schema.ts'

type Rol = 'admin' | 'empleado'

/** Peticiones a /api/equipos con la sesión de un miembro aprobado con ese rol. */
async function api(rol: Rol = 'empleado') {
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
  const cookie = `equitrak_sesion=${token}`
  const app = crearAppDePrueba()

  return {
    personalId,
    listar: (consulta = '') => request(app).get(`/api/equipos${consulta}`).set('Cookie', cookie),
    ver: (id: number | string) => request(app).get(`/api/equipos/${id}`).set('Cookie', cookie),
    crear: (datos: object) => request(app).post('/api/equipos').set('Cookie', cookie).send(datos),
    editar: (id: number | string, datos: object) =>
      request(app).put(`/api/equipos/${id}`).set('Cookie', cookie).send(datos),
  }
}

/** Equipo ya registrado, con el estado físico y la ubicación que le daría seguimiento. */
async function equipoRegistrado(
  datos: Partial<typeof equipos.$inferInsert> = {},
  estado: Partial<typeof estadosEquipo.$inferInsert> = {},
) {
  const equipo = await crearEquipo(datos)
  await baseDePruebas()
    .insert(estadosEquipo)
    .values({
      equipoId: equipo.id,
      estadoFisico: 'disponible',
      ubicacionDeclarada: 'Bodega',
      ...estado,
    })
  return equipo
}

/** Día que queda a `n` días de hoy en Tegucigalpa, para que las pruebas no caduquen. */
function dia(n: number): string {
  return sumarDias(hoyEnTegucigalpa(), n)
}

function datosEquipo(categoriaId: number, datos: Partial<ValoresEquipo> = {}): ValoresEquipo {
  return {
    categoriaId,
    codigoInterno: 'EXC-001',
    numeroSerie: 'CAT0320D2001',
    nombre: 'Excavadora CAT 320',
    tarifaDiaria: '4500.00',
    ...datos,
  }
}

function equiposGuardados() {
  return baseDePruebas().select().from(equipos).orderBy(equipos.id)
}

const noEncontrado = { error: { codigo: 'NO_ENCONTRADO', mensaje: 'El equipo no existe.' } }

const codigoRepetido = {
  error: {
    codigo: 'CODIGO_REPETIDO',
    mensaje: 'Revise los campos marcados.',
    campos: { codigoInterno: 'Ya existe un equipo con este código interno.' },
  },
}

const serieRepetida = {
  error: {
    codigo: 'SERIE_REPETIDA',
    mensaje: 'Revise los campos marcados.',
    campos: { numeroSerie: 'Ya existe un equipo con este número de serie.' },
  },
}

const tarifaSoloAdmin = {
  error: {
    codigo: 'ACCESO_DENEGADO',
    mensaje: 'Solo un admin puede cambiar la tarifa diaria.',
    campos: { tarifaDiaria: 'Solo un admin puede cambiar la tarifa diaria.' },
  },
}

describe('rutas de equipos sin sesión', () => {
  it.each([
    ['get', '/api/equipos'],
    ['get', '/api/equipos/1'],
    ['post', '/api/equipos'],
    ['put', '/api/equipos/1'],
  ] as const)('%s %s responde 401', async (metodo, url) => {
    const respuesta = await request(crearAppDePrueba())[metodo](url).send({})

    expect(respuesta.status).toBe(401)
    expect(respuesta.body.error.codigo).toBe('NO_AUTENTICADO')
  })
})

describe('POST /api/equipos', () => {
  it('un empleado da de alta el equipo, que queda disponible en la bodega', async () => {
    const { id: categoriaId } = await crearCategoria({ nombre: 'Excavadoras' })
    const empleado = await api('empleado')

    const respuesta = await empleado.crear(
      datosEquipo(categoriaId, { codigoInterno: ' EXC-001 ', tarifaDiaria: '4,500.5' }),
    )

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toEqual({
      id: expect.any(Number),
      categoriaId,
      categoria: 'Excavadoras',
      codigoInterno: 'EXC-001',
      numeroSerie: 'CAT0320D2001',
      nombre: 'Excavadora CAT 320',
      tarifaDiaria: '4500.50',
      estadoFisico: 'disponible',
      estadoMostrado: 'disponible',
      ubicacionDeclarada: 'Bodega',
      creadoEn: expect.any(String),
    })
    const equipoId = respuesta.body.id
    expect(await baseDePruebas().select().from(estadosEquipo)).toMatchObject([
      { equipoId, estadoFisico: 'disponible', ubicacionDeclarada: 'Bodega' },
    ])
    expect(await baseDePruebas().select().from(historialEstado)).toMatchObject([
      {
        equipoId,
        estadoAnterior: null,
        estadoNuevo: 'disponible',
        personalId: empleado.personalId,
      },
    ])
  })

  it('responde 400 con un error por campo', async () => {
    const respuesta = await (
      await api()
    ).crear({
      categoriaId: '',
      codigoInterno: '',
      numeroSerie: ' ',
      nombre: '',
      tarifaDiaria: '0',
    })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error).toEqual({
      codigo: 'VALIDACION',
      mensaje: 'Revise los campos marcados.',
      campos: {
        categoriaId: 'Por favor, elija la categoría del equipo.',
        codigoInterno: 'Por favor, ingrese el código interno.',
        numeroSerie: 'Por favor, ingrese el número de serie.',
        nombre: 'Por favor, ingrese el nombre del equipo.',
        tarifaDiaria:
          'Ingrese la tarifa en lempiras, mayor que 0 y con hasta 2 decimales (ej. 1500.00).',
      },
    })
    expect(await equiposGuardados()).toEqual([])
  })

  it('responde 400 con el error en la categoría si no existe', async () => {
    const respuesta = await (await api()).crear(datosEquipo(999))

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error).toEqual({
      codigo: 'VALIDACION',
      mensaje: 'Revise los campos marcados.',
      campos: { categoriaId: 'La categoría elegida no existe.' },
    })
  })

  it('responde 409 con el error en el código interno si ya existe, sin registrar nada', async () => {
    const { categoriaId } = await equipoRegistrado({ codigoInterno: 'EXC-001' })

    const respuesta = await (
      await api()
    ).crear(datosEquipo(categoriaId, { codigoInterno: 'EXC-001 ' }))

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual(codigoRepetido)
    expect(await equiposGuardados()).toHaveLength(1)
    expect(await baseDePruebas().select().from(historialEstado)).toEqual([])
  })

  it('responde 409 con el error en el número de serie si ya existe', async () => {
    const { categoriaId } = await equipoRegistrado({ numeroSerie: 'CAT0320D2001' })

    const respuesta = await (await api()).crear(datosEquipo(categoriaId))

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual(serieRepetida)
  })
})

describe('GET /api/equipos', () => {
  it('lista la primera página por código interno, con su categoría, tarifa y estado', async () => {
    const { id: categoriaId } = await crearCategoria({ nombre: 'Compactadoras' })
    await equipoRegistrado({ codigoInterno: 'EXC-002', categoriaId })
    await equipoRegistrado(
      { codigoInterno: 'COM-001', categoriaId, nombre: 'Rodo compactador', tarifaDiaria: '1800' },
      { estadoFisico: 'alquilado', ubicacionDeclarada: 'Residencial Los Pinos' },
    )
    await equipoRegistrado({ codigoInterno: 'EXC-001', categoriaId })

    const respuesta = await (await api()).listar('?limite=2')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ pagina: 1, limite: 2, total: 3 })
    expect(respuesta.body.datos).toEqual([
      {
        id: expect.any(Number),
        categoriaId,
        categoria: 'Compactadoras',
        codigoInterno: 'COM-001',
        numeroSerie: expect.any(String),
        nombre: 'Rodo compactador',
        tarifaDiaria: '1800.00',
        estadoFisico: 'alquilado',
        estadoMostrado: 'alquilado',
        ubicacionDeclarada: 'Residencial Los Pinos',
        creadoEn: expect.any(String),
      },
      expect.objectContaining({ codigoInterno: 'EXC-001' }),
    ])
  })

  it('devuelve la página pedida y usa 20 equipos por página si no se indica', async () => {
    await equipoRegistrado({ codigoInterno: 'B' })
    await equipoRegistrado({ codigoInterno: 'A' })

    const segunda = await (await api()).listar('?pagina=2&limite=1')
    const porDefecto = await (await api()).listar()

    expect(segunda.body).toMatchObject({ pagina: 2, limite: 1, total: 2 })
    expect(segunda.body.datos).toMatchObject([{ codigoInterno: 'B' }])
    expect(porDefecto.body).toMatchObject({ pagina: 1, limite: 20, total: 2 })
  })

  it.each(['pagina=0', 'limite=101', 'categoria=abc', 'categoria=0', 'estado=perdido'])(
    'responde 400 con ?%s',
    async (consulta) => {
      const respuesta = await (await api()).listar(`?${consulta}`)

      expect(respuesta.status).toBe(400)
      expect(respuesta.body.error.codigo).toBe('VALIDACION')
    },
  )

  it('filtra por categoría', async () => {
    const { id: excavadoras } = await crearCategoria({ nombre: 'Excavadoras' })
    await equipoRegistrado({ codigoInterno: 'EXC-001', categoriaId: excavadoras })
    await equipoRegistrado({ codigoInterno: 'COM-001' })

    const respuesta = await (await api()).listar(`?categoria=${excavadoras}`)

    expect(respuesta.body.total).toBe(1)
    expect(respuesta.body.datos).toMatchObject([{ codigoInterno: 'EXC-001' }])
  })

  it('filtra por estado físico, junto con la búsqueda', async () => {
    await equipoRegistrado({ codigoInterno: 'EXC-001' }, { estadoFisico: 'en_mantenimiento' })
    await equipoRegistrado({ codigoInterno: 'EXC-002' })
    await equipoRegistrado({ codigoInterno: 'COM-001' }, { estadoFisico: 'en_mantenimiento' })

    const enMantenimiento = await (await api()).listar('?estado=en_mantenimiento&busqueda=exc-')
    const alquilados = await (await api()).listar('?estado=alquilado')

    expect(enMantenimiento.body.total).toBe(1)
    expect(enMantenimiento.body.datos).toMatchObject([
      { codigoInterno: 'EXC-001', estadoFisico: 'en_mantenimiento' },
    ])
    expect(alquilados.body).toMatchObject({ datos: [], total: 0 })
  })

  it('muestra reservado un equipo disponible con una reserva futura (ADR 0008)', async () => {
    const reservado = await equipoRegistrado({ codigoInterno: 'EXC-001' })
    await equipoRegistrado({ codigoInterno: 'EXC-002' })
    const alquilado = await equipoRegistrado(
      { codigoInterno: 'EXC-003' },
      { estadoFisico: 'alquilado' },
    )
    await crearLinea({ equipoId: reservado.id, fechaInicio: dia(3), fechaFin: dia(5) })
    await crearLinea({ equipoId: alquilado.id, fechaInicio: dia(7), fechaFin: dia(9) })

    const respuesta = await (await api()).listar()

    expect(respuesta.body.datos).toMatchObject([
      { codigoInterno: 'EXC-001', estadoFisico: 'disponible', estadoMostrado: 'reservado' },
      { codigoInterno: 'EXC-002', estadoFisico: 'disponible', estadoMostrado: 'disponible' },
      { codigoInterno: 'EXC-003', estadoFisico: 'alquilado', estadoMostrado: 'alquilado' },
    ])
  })

  it('filtra por estado mostrado: reservado y disponible reparten los equipos disponibles', async () => {
    const reservado = await equipoRegistrado({ codigoInterno: 'EXC-001' })
    await equipoRegistrado({ codigoInterno: 'EXC-002' })
    await equipoRegistrado({ codigoInterno: 'EXC-003' }, { estadoFisico: 'alquilado' })
    await crearLinea({ equipoId: reservado.id, fechaInicio: dia(3), fechaFin: dia(5) })

    const reservados = await (await api()).listar('?estado=reservado')
    const disponibles = await (await api()).listar('?estado=disponible')

    expect(reservados.body).toMatchObject({ datos: [{ codigoInterno: 'EXC-001' }], total: 1 })
    expect(disponibles.body).toMatchObject({ datos: [{ codigoInterno: 'EXC-002' }], total: 1 })
  })

  it.each([
    ['el código interno, sin distinguir mayúsculas', 'exc-0'],
    ['el número de serie', '320D2'],
    ['el nombre', 'cat 320'],
  ])('busca por %s', async (_caso, busqueda) => {
    await equipoRegistrado({
      codigoInterno: 'EXC-001',
      numeroSerie: 'CAT0320D2001',
      nombre: 'Excavadora CAT 320',
    })
    await equipoRegistrado({ codigoInterno: 'COM-001', numeroSerie: 'BW120', nombre: 'Rodo' })

    const respuesta = await (await api()).listar(`?busqueda=${encodeURIComponent(busqueda)}`)

    expect(respuesta.body.total).toBe(1)
    expect(respuesta.body.datos).toMatchObject([{ codigoInterno: 'EXC-001' }])
  })

  it('trata % y _ de la búsqueda como texto', async () => {
    await equipoRegistrado()

    const respuesta = await (await api()).listar('?busqueda=%25')

    expect(respuesta.body.total).toBe(0)
  })

  it('muestra como disponible en la bodega un equipo sin estado registrado', async () => {
    await crearEquipo({ codigoInterno: 'EXC-001' })

    const respuesta = await (await api()).listar()

    expect(respuesta.body.datos).toMatchObject([
      {
        codigoInterno: 'EXC-001',
        estadoFisico: 'disponible',
        estadoMostrado: 'disponible',
        ubicacionDeclarada: 'Bodega',
      },
    ])
  })
})

describe('GET /api/equipos/:id', () => {
  it('devuelve el equipo con su estado físico y su ubicación declarada', async () => {
    const { id } = await equipoRegistrado(
      { codigoInterno: 'EXC-001', tarifaDiaria: '4500' },
      { estadoFisico: 'alquilado', ubicacionDeclarada: 'Residencial Los Pinos' },
    )

    const respuesta = await (await api()).ver(id)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({
      id,
      codigoInterno: 'EXC-001',
      tarifaDiaria: '4500.00',
      estadoFisico: 'alquilado',
      estadoMostrado: 'alquilado',
      ubicacionDeclarada: 'Residencial Los Pinos',
    })
  })

  it('muestra reservado un equipo disponible con una reserva futura', async () => {
    const { id } = await equipoRegistrado()
    await crearLinea({ equipoId: id, fechaInicio: dia(3), fechaFin: dia(5) })

    const respuesta = await (await api()).ver(id)

    expect(respuesta.body).toMatchObject({
      estadoFisico: 'disponible',
      estadoMostrado: 'reservado',
    })
  })

  it.each(['999', 'abc', '0', '2147483648'])('responde 404 con el id %j', async (id) => {
    const respuesta = await (await api()).ver(id)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(noEncontrado)
  })
})

describe('PUT /api/equipos/:id', () => {
  it('un empleado edita los datos si conserva la tarifa diaria', async () => {
    const { id } = await equipoRegistrado({ tarifaDiaria: '4500.00' })
    const { id: otraCategoria } = await crearCategoria({ nombre: 'Retroexcavadoras' })

    const respuesta = await (
      await api('empleado')
    ).editar(
      id,
      datosEquipo(otraCategoria, { nombre: 'Retroexcavadora CAT 420', tarifaDiaria: '4500' }),
    )

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({
      id,
      categoriaId: otraCategoria,
      categoria: 'Retroexcavadoras',
      nombre: 'Retroexcavadora CAT 420',
      tarifaDiaria: '4500.00',
      estadoFisico: 'disponible',
    })
  })

  it('el admin cambia la tarifa diaria', async () => {
    const { id, categoriaId } = await equipoRegistrado({ tarifaDiaria: '4500.00' })

    const respuesta = await (
      await api('admin')
    ).editar(id, datosEquipo(categoriaId, { tarifaDiaria: '5200.75' }))

    expect(respuesta.status).toBe(200)
    expect(respuesta.body.tarifaDiaria).toBe('5200.75')
    expect(await equiposGuardados()).toMatchObject([{ id, tarifaDiaria: '5200.75' }])
  })

  it('responde 403 a un empleado que cambia la tarifa diaria y no guarda nada', async () => {
    const equipo = await equipoRegistrado({ nombre: 'Excavadora CAT 320', tarifaDiaria: '4500.00' })

    const respuesta = await (
      await api('empleado')
    ).editar(
      equipo.id,
      datosEquipo(equipo.categoriaId, { nombre: 'Otro nombre', tarifaDiaria: '100' }),
    )

    expect(respuesta.status).toBe(403)
    expect(respuesta.body).toEqual(tarifaSoloAdmin)
    expect(await equiposGuardados()).toEqual([equipo])
  })

  it('permite conservar su propio código y serie, pero no tomar los de otro equipo', async () => {
    const otro = await equipoRegistrado({ codigoInterno: 'EXC-002', numeroSerie: 'SERIE-2' })
    const { id, categoriaId } = await equipoRegistrado({
      codigoInterno: 'EXC-001',
      numeroSerie: 'SERIE-1',
    })
    const empleado = await api()
    const propios = { codigoInterno: 'EXC-001', numeroSerie: 'SERIE-1', tarifaDiaria: '1500' }

    const conservar = await empleado.editar(id, datosEquipo(categoriaId, propios))
    const codigoAjeno = await empleado.editar(
      id,
      datosEquipo(categoriaId, { ...propios, codigoInterno: otro.codigoInterno }),
    )
    const serieAjena = await empleado.editar(
      id,
      datosEquipo(categoriaId, { ...propios, numeroSerie: otro.numeroSerie }),
    )

    expect(conservar.status).toBe(200)
    expect(codigoAjeno.status).toBe(409)
    expect(codigoAjeno.body).toEqual(codigoRepetido)
    expect(serieAjena.status).toBe(409)
    expect(serieAjena.body).toEqual(serieRepetida)
  })

  it('responde 400 con un error por campo', async () => {
    const { id, categoriaId } = await equipoRegistrado()

    const respuesta = await (await api()).editar(id, datosEquipo(categoriaId, { nombre: ' ' }))

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({
      nombre: 'Por favor, ingrese el nombre del equipo.',
    })
  })

  it('responde 400 si la categoría nueva no existe', async () => {
    const { id } = await equipoRegistrado({ tarifaDiaria: '1500.00' })

    const respuesta = await (await api()).editar(id, datosEquipo(999, { tarifaDiaria: '1500' }))

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({
      categoriaId: 'La categoría elegida no existe.',
    })
  })

  it('responde 404 si el equipo no existe', async () => {
    const { id: categoriaId } = await crearCategoria()

    const respuesta = await (await api('admin')).editar(999, datosEquipo(categoriaId))

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(noEncontrado)
  })
})
