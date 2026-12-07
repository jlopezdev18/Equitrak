import { asc, eq } from 'drizzle-orm'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import { crearCategoria, crearEquipo, crearPersonal } from '../../test/datos-de-prueba.ts'
import { sesiones } from '../auth/schema.ts'
import { generarToken, hashDelToken } from '../auth/sesiones.ts'
import { estadosEquipo, historialEstado } from './schema.ts'

/** Peticiones con la sesión de un miembro aprobado: un empleado, salvo que se pida un admin. */
async function api(nombreCompleto = 'Ana López', rol: 'admin' | 'empleado' = 'empleado') {
  const { id: personalId } = await crearPersonal({
    estadoCuenta: 'aprobada',
    nombreCompleto,
    rol,
  })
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
    app,
    historial: (id: number | string, consulta = '') =>
      request(app).get(`/api/equipos/${id}/historial${consulta}`).set('Cookie', cookie),
    ubicacion: (id: number | string, datos: object) =>
      request(app).put(`/api/equipos/${id}/ubicacion`).set('Cookie', cookie).send(datos),
    baja: (id: number | string, datos: object) =>
      request(app).post(`/api/equipos/${id}/baja`).set('Cookie', cookie).send(datos),
    /** Sin datos, la petición va sin cuerpo. */
    reactivacion: (id: number | string, datos?: object) => {
      const peticion = request(app).post(`/api/equipos/${id}/reactivacion`).set('Cookie', cookie)
      return datos ? peticion.send(datos) : peticion
    },
    crearEquipo: (datos: object) =>
      request(app).post('/api/equipos').set('Cookie', cookie).send(datos),
    verEquipo: (id: number) => request(app).get(`/api/equipos/${id}`).set('Cookie', cookie),
    borrarHistorial: (id: number) =>
      request(app).delete(`/api/equipos/${id}/historial`).set('Cookie', cookie),
  }
}

/** Equipo en la bodega con su fila de alta en el historial, a nombre de ese miembro. */
async function equipoDadoDeAlta(personalId: number) {
  const { id } = await crearEquipo()
  await baseDePruebas()
    .insert(estadosEquipo)
    .values({ equipoId: id, estadoFisico: 'disponible', ubicacionDeclarada: 'Bodega' })
  await baseDePruebas()
    .insert(historialEstado)
    .values({
      equipoId: id,
      estadoNuevo: 'disponible',
      ubicacion: 'Bodega',
      nota: 'Alta del equipo.',
      personalId,
      creadoEn: new Date('2026-12-01T15:00:00Z'),
    })
  return id
}

const noEncontrado = { error: { codigo: 'NO_ENCONTRADO', mensaje: 'El equipo no existe.' } }

describe('PUT /api/equipos/:id/ubicacion', () => {
  it('actualiza la ubicación sin cambiar el estado y lo anota en el historial', async () => {
    const { ubicacion, personalId } = await api('Luis Mejía')
    const equipoId = await equipoDadoDeAlta(personalId)

    const respuesta = await ubicacion(equipoId, {
      ubicacion: '  Residencial Los Pinos ',
      nota: 'Se movió con grúa.',
    })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      id: expect.any(Number),
      estadoAnterior: 'disponible',
      estadoNuevo: 'disponible',
      ubicacion: 'Residencial Los Pinos',
      nota: 'Se movió con grúa.',
      personal: 'Luis Mejía',
      creadoEn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    })
    expect(await baseDePruebas().select().from(estadosEquipo)).toMatchObject([
      { equipoId, estadoFisico: 'disponible', ubicacionDeclarada: 'Residencial Los Pinos' },
    ])
    expect(await baseDePruebas().select().from(historialEstado)).toHaveLength(2)
  })

  it('guarda la nota vacía como null', async () => {
    const { ubicacion, personalId } = await api()
    const equipoId = await equipoDadoDeAlta(personalId)

    const respuesta = await ubicacion(equipoId, { ubicacion: 'Taller', nota: '' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ ubicacion: 'Taller', nota: null })
  })

  it('responde 400 con el error en el campo si falta la ubicación, sin guardar nada', async () => {
    const { ubicacion, personalId } = await api()
    const equipoId = await equipoDadoDeAlta(personalId)

    const respuesta = await ubicacion(equipoId, { ubicacion: '  ' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'VALIDACION',
        mensaje: 'Revise los campos marcados.',
        campos: { ubicacion: 'Por favor, ingrese la ubicación del equipo.' },
      },
    })
    expect(await baseDePruebas().select().from(historialEstado)).toHaveLength(1)
  })

  it.each(['999', 'abc', '0'])('responde 404 si el equipo %s no existe', async (id) => {
    const { ubicacion } = await api()

    const respuesta = await ubicacion(id, { ubicacion: 'Taller' })

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(noEncontrado)
  })

  it('exige sesión', async () => {
    const { app } = await api()

    const respuesta = await request(app).put('/api/equipos/1/ubicacion').send({ ubicacion: 'X' })

    expect(respuesta.status).toBe(401)
  })
})

describe('GET /api/equipos/:id/historial', () => {
  it('devuelve el historial del más reciente al más antiguo, con cada responsable', async () => {
    const { historial, ubicacion, personalId } = await api('Ana López')
    const equipoId = await equipoDadoDeAlta(personalId)
    await ubicacion(equipoId, { ubicacion: 'Taller' })
    await ubicacion(equipoId, { ubicacion: 'Residencial Los Pinos', nota: 'Pedido del cliente.' })

    const respuesta = await historial(equipoId)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ pagina: 1, limite: 20, total: 3 })
    expect(respuesta.body.datos).toEqual([
      expect.objectContaining({
        estadoAnterior: 'disponible',
        estadoNuevo: 'disponible',
        ubicacion: 'Residencial Los Pinos',
        nota: 'Pedido del cliente.',
        personal: 'Ana López',
      }),
      expect.objectContaining({ ubicacion: 'Taller', nota: null }),
      {
        id: expect.any(Number),
        estadoAnterior: null,
        estadoNuevo: 'disponible',
        ubicacion: 'Bodega',
        nota: 'Alta del equipo.',
        personal: 'Ana López',
        creadoEn: '2026-12-01T15:00:00.000Z',
      },
    ])
  })

  it('pagina con ?pagina=&limite=', async () => {
    const { historial, ubicacion, personalId } = await api()
    const equipoId = await equipoDadoDeAlta(personalId)
    await ubicacion(equipoId, { ubicacion: 'Taller' })

    const respuesta = await historial(equipoId, '?pagina=2&limite=1')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ pagina: 2, limite: 1, total: 2 })
    expect(respuesta.body.datos).toEqual([expect.objectContaining({ ubicacion: 'Bodega' })])
  })

  it('responde 400 con una página inválida', async () => {
    const { historial, personalId } = await api()
    const equipoId = await equipoDadoDeAlta(personalId)

    const respuesta = await historial(equipoId, '?limite=101')

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error).toMatchObject({ codigo: 'VALIDACION' })
  })

  it('responde 404 si el equipo no existe', async () => {
    const { historial } = await api()

    const respuesta = await historial(999)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(noEncontrado)
  })

  it('incluye el alta de un equipo registrado por la API', async () => {
    const { crearEquipo: alta, historial } = await api('Luis Mejía')
    const { id: categoriaId } = await crearCategoria()
    const { body: equipo } = await alta({
      categoriaId,
      codigoInterno: 'EXC-001',
      numeroSerie: 'CAT0320D2001',
      nombre: 'Excavadora CAT 320',
      tarifaDiaria: '4500',
    })

    const respuesta = await historial(equipo.id)

    expect(respuesta.body.datos).toEqual([
      expect.objectContaining({
        estadoAnterior: null,
        estadoNuevo: 'disponible',
        ubicacion: 'Bodega',
        personal: 'Luis Mejía',
      }),
    ])
  })

  it('no ofrece forma de borrar el historial', async () => {
    const { borrarHistorial, personalId } = await api()
    const equipoId = await equipoDadoDeAlta(personalId)

    expect((await borrarHistorial(equipoId)).status).toBe(404)
    expect(await baseDePruebas().select().from(historialEstado)).toHaveLength(1)
  })

  it('no impide que las rutas de catálogo respondan', async () => {
    const { verEquipo, ubicacion, personalId } = await api()
    const equipoId = await equipoDadoDeAlta(personalId)
    await ubicacion(equipoId, { ubicacion: 'Taller' })

    const respuesta = await verEquipo(equipoId)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({
      estadoFisico: 'disponible',
      ubicacionDeclarada: 'Taller',
    })
  })
})

/** Estado actual del equipo y las filas de su historial, de la más antigua a la más reciente. */
async function estadoEHistorial(equipoId: number) {
  const [estado] = await baseDePruebas()
    .select()
    .from(estadosEquipo)
    .where(eq(estadosEquipo.equipoId, equipoId))
  const historial = await baseDePruebas()
    .select()
    .from(historialEstado)
    .where(eq(historialEstado.equipoId, equipoId))
    .orderBy(asc(historialEstado.id))
  return { estado, historial }
}

/** Pasa el equipo a ese estado físico y ubicación, como lo dejarían alquileres o mantenimiento. */
async function ponerEn(
  equipoId: number,
  estadoFisico: (typeof estadosEquipo.$inferInsert)['estadoFisico'],
  ubicacionDeclarada: string,
) {
  await baseDePruebas()
    .update(estadosEquipo)
    .set({ estadoFisico, ubicacionDeclarada })
    .where(eq(estadosEquipo.equipoId, equipoId))
}

const accesoDenegado = {
  error: { codigo: 'ACCESO_DENEGADO', mensaje: 'No tiene permiso para realizar esta acción.' },
}

describe('POST /api/equipos/:id/baja', () => {
  it.each([
    ['disponible', 'Bodega'],
    ['alquilado', 'Residencial Los Pinos'],
    ['en_mantenimiento', 'Taller'],
  ] as const)(
    'el admin da de baja un equipo %s, que se queda en su ubicación, y lo anota en el historial',
    async (estadoFisico, ubicacionDeclarada) => {
      const { baja, personalId } = await api('Marta Ruiz', 'admin')
      const equipoId = await equipoDadoDeAlta(personalId)
      await ponerEn(equipoId, estadoFisico, ubicacionDeclarada)

      const respuesta = await baja(equipoId, { motivo: '  Motor fundido. ' })

      expect(respuesta.status).toBe(200)
      expect(respuesta.body).toEqual({ estadoFisico: 'fuera_de_servicio', ubicacionDeclarada })
      const { estado, historial } = await estadoEHistorial(equipoId)
      expect(estado).toMatchObject({ estadoFisico: 'fuera_de_servicio', ubicacionDeclarada })
      expect(historial.at(-1)).toMatchObject({
        estadoAnterior: estadoFisico,
        estadoNuevo: 'fuera_de_servicio',
        ubicacion: ubicacionDeclarada,
        nota: 'Motor fundido.',
        personalId,
      })
    },
  )

  it('responde 400 si falta el motivo, sin cambiar nada', async () => {
    const { baja, personalId } = await api('Marta Ruiz', 'admin')
    const equipoId = await equipoDadoDeAlta(personalId)

    const respuesta = await baja(equipoId, { motivo: ' ' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'VALIDACION',
        mensaje: 'Revise los campos marcados.',
        campos: { motivo: 'Por favor, indique el motivo de la baja.' },
      },
    })
    expect(await estadoEHistorial(equipoId)).toMatchObject({
      estado: { estadoFisico: 'disponible' },
      historial: [expect.anything()],
    })
  })

  it('responde 409 si el equipo ya está fuera de servicio', async () => {
    const { baja, personalId } = await api('Marta Ruiz', 'admin')
    const equipoId = await equipoDadoDeAlta(personalId)
    await ponerEn(equipoId, 'fuera_de_servicio', 'Bodega')

    const respuesta = await baja(equipoId, { motivo: 'Otra vez.' })

    expect(respuesta.status).toBe(409)
    expect(respuesta.body.error).toMatchObject({ codigo: 'TRANSICION_NO_PERMITIDA' })
    expect((await estadoEHistorial(equipoId)).historial).toHaveLength(1)
  })

  it.each(['999', 'abc'])('responde 404 si el equipo %s no existe', async (id) => {
    const { baja } = await api('Marta Ruiz', 'admin')

    const respuesta = await baja(id, { motivo: 'Motor fundido.' })

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(noEncontrado)
  })

  it('responde 403 a un empleado, sin cambiar nada', async () => {
    const { baja, personalId } = await api()
    const equipoId = await equipoDadoDeAlta(personalId)

    const respuesta = await baja(equipoId, { motivo: 'Motor fundido.' })

    expect(respuesta.status).toBe(403)
    expect(respuesta.body).toEqual(accesoDenegado)
    expect(await estadoEHistorial(equipoId)).toMatchObject({
      estado: { estadoFisico: 'disponible' },
      historial: [expect.anything()],
    })
  })

  it('exige sesión', async () => {
    const { app } = await api()

    const respuesta = await request(app).post('/api/equipos/1/baja').send({ motivo: 'X' })

    expect(respuesta.status).toBe(401)
  })
})

describe('POST /api/equipos/:id/reactivacion', () => {
  it('el admin reactiva un equipo fuera de servicio, que vuelve disponible a la bodega', async () => {
    const { reactivacion, personalId } = await api('Marta Ruiz', 'admin')
    const equipoId = await equipoDadoDeAlta(personalId)
    await ponerEn(equipoId, 'fuera_de_servicio', 'Residencial Los Pinos')

    const respuesta = await reactivacion(equipoId, { nota: ' Motor reparado. ' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({ estadoFisico: 'disponible', ubicacionDeclarada: 'Bodega' })
    const { estado, historial } = await estadoEHistorial(equipoId)
    expect(estado).toMatchObject({ estadoFisico: 'disponible', ubicacionDeclarada: 'Bodega' })
    expect(historial.at(-1)).toMatchObject({
      estadoAnterior: 'fuera_de_servicio',
      estadoNuevo: 'disponible',
      ubicacion: 'Bodega',
      nota: 'Motor reparado.',
      personalId,
    })
  })

  it('acepta la reactivación sin cuerpo ni nota', async () => {
    const { reactivacion, personalId } = await api('Marta Ruiz', 'admin')
    const equipoId = await equipoDadoDeAlta(personalId)
    await ponerEn(equipoId, 'fuera_de_servicio', 'Bodega')

    expect((await reactivacion(equipoId)).status).toBe(200)
    expect((await estadoEHistorial(equipoId)).historial.at(-1)).toMatchObject({ nota: null })
  })

  it('responde 409 si el equipo no está fuera de servicio', async () => {
    const { reactivacion, personalId } = await api('Marta Ruiz', 'admin')
    const equipoId = await equipoDadoDeAlta(personalId)
    await ponerEn(equipoId, 'alquilado', 'Residencial Los Pinos')

    const respuesta = await reactivacion(equipoId)

    expect(respuesta.status).toBe(409)
    expect(respuesta.body.error).toEqual({
      codigo: 'TRANSICION_NO_PERMITIDA',
      mensaje: 'Solo se reactiva un equipo fuera de servicio; este está alquilado.',
    })
    expect(await estadoEHistorial(equipoId)).toMatchObject({
      estado: { estadoFisico: 'alquilado', ubicacionDeclarada: 'Residencial Los Pinos' },
      historial: [expect.anything()],
    })
  })

  it('responde 400 si la nota es demasiado larga', async () => {
    const { reactivacion, personalId } = await api('Marta Ruiz', 'admin')
    const equipoId = await equipoDadoDeAlta(personalId)
    await ponerEn(equipoId, 'fuera_de_servicio', 'Bodega')

    const respuesta = await reactivacion(equipoId, { nota: 'a'.repeat(501) })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({
      nota: 'La nota debe tener como máximo 500 caracteres.',
    })
  })

  it('responde 404 si el equipo no existe', async () => {
    const { reactivacion } = await api('Marta Ruiz', 'admin')

    const respuesta = await reactivacion(999)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(noEncontrado)
  })

  it('responde 403 a un empleado, sin cambiar nada', async () => {
    const { reactivacion, personalId } = await api()
    const equipoId = await equipoDadoDeAlta(personalId)
    await ponerEn(equipoId, 'fuera_de_servicio', 'Bodega')

    const respuesta = await reactivacion(equipoId)

    expect(respuesta.status).toBe(403)
    expect(respuesta.body).toEqual(accesoDenegado)
    expect((await estadoEHistorial(equipoId)).estado).toMatchObject({
      estadoFisico: 'fuera_de_servicio',
    })
  })

  it('exige sesión', async () => {
    const { app } = await api()

    expect((await request(app).post('/api/equipos/1/reactivacion')).status).toBe(401)
  })
})
