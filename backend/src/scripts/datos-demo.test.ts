import { hoyEnTegucigalpa } from '@equitrak/shared'
import { count, eq } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { lineasQueVencenManana, lineasVencidas } from '../modules/alquileres/index.ts'
import { listarAlquileres } from '../modules/alquileres/lista.ts'
import { alquileres, lineasAlquiler } from '../modules/alquileres/schema.ts'
import { personal, sesiones } from '../modules/auth/schema.ts'
import { generarToken, hashDelToken } from '../modules/auth/sesiones.ts'
import { categorias, equipos } from '../modules/catalogo/schema.ts'
import { clientes } from '../modules/clientes/schema.ts'
import { facturas, pagos } from '../modules/facturacion/schema.ts'
import { ordenesMantenimiento } from '../modules/mantenimiento/schema.ts'
import { estadosEquipo, historialEstado } from '../modules/seguimiento/schema.ts'
import { baseDePruebas, crearAppDePrueba } from '../test/base-de-pruebas.ts'
import { crearCategoria } from '../test/datos-de-prueba.ts'
import { CUENTAS_DEMO, cargarDemo, type OpcionesDemo } from './datos-demo.ts'

const hoy = hoyEnTegucigalpa()

function cargar(opciones?: OpcionesDemo) {
  return cargarDemo(baseDePruebas(), opciones)
}

function iniciarSesion(identifier: string, password: string) {
  return request(crearAppDePrueba())
    .post('/api/auth/login')
    .send({ identifier, password, remember: false })
}

/** Cookie de una sesión vigente del admin de la demo, cuya contraseña nadie conoce. */
async function sesionDelAdmin(): Promise<string> {
  const [admin] = await baseDePruebas()
    .select({ id: personal.id })
    .from(personal)
    .where(eq(personal.correo, CUENTAS_DEMO.firmante.correo))
  const token = generarToken()
  await baseDePruebas()
    .insert(sesiones)
    .values({
      id: hashDelToken(token),
      personalId: admin.id,
      expiraEn: new Date(Date.now() + 60_000),
      recordarme: false,
    })
  return `equitrak_sesion=${token}`
}

/** Filas de cada tabla que llena la demo. */
async function filasPorTabla() {
  const contar = async (tabla: PgTable) => {
    const [{ total }] = await baseDePruebas().select({ total: count() }).from(tabla)
    return total
  }
  return {
    personal: await contar(personal),
    categorias: await contar(categorias),
    equipos: await contar(equipos),
    estados: await contar(estadosEquipo),
    historial: await contar(historialEstado),
    clientes: await contar(clientes),
    alquileres: await contar(alquileres),
    lineas: await contar(lineasAlquiler),
    facturas: await contar(facturas),
    pagos: await contar(pagos),
    ordenes: await contar(ordenesMantenimiento),
  }
}

/** Código interno de los equipos en cada estado físico. */
async function equiposPorEstado(): Promise<Record<string, string[]>> {
  const filas = await baseDePruebas()
    .select({ codigo: equipos.codigoInterno, estado: estadosEquipo.estadoFisico })
    .from(estadosEquipo)
    .innerJoin(equipos, eq(equipos.id, estadosEquipo.equipoId))
  const porEstado: Record<string, string[]> = {}
  for (const { codigo, estado } of filas) (porEstado[estado] ??= []).push(codigo)
  for (const codigos of Object.values(porEstado)) codigos.sort()
  return porEstado
}

describe('cargarDemo: personal, catálogo y clientes', () => {
  it('sobre una base vacía crea el personal, las categorías, los equipos y los clientes', async () => {
    await expect(cargar()).resolves.toMatchObject({
      personal: 3,
      categorias: 5,
      equipos: 20,
      clientes: 10,
    })

    expect(await filasPorTabla()).toMatchObject({
      personal: 3,
      categorias: 5,
      equipos: 20,
      estados: 20,
      clientes: 10,
    })
  })

  it('el empleado aprobado inicia sesión con su contraseña de demo; la cuenta pendiente no', async () => {
    await cargar()
    const { empleado, pendiente } = CUENTAS_DEMO

    const entrada = await iniciarSesion(empleado.correo, empleado.contrasena)
    expect(entrada.status).toBe(200)
    expect(entrada.body).toMatchObject({ rol: 'empleado', estadoCuenta: 'aprobada' })
    const conTelefono = await iniciarSesion(empleado.telefono, empleado.contrasena)
    expect(conTelefono.status).toBe(200)

    const rechazo = await iniciarSesion(pendiente.correo, pendiente.contrasena)
    expect(rechazo.status).toBe(403)
    expect(rechazo.body.error.codigo).toBe('CUENTA_PENDIENTE')
  })

  it('el admin de la demo registra los alquileres y firma todo el historial', async () => {
    await cargar()
    const [admin] = await baseDePruebas()
      .select()
      .from(personal)
      .where(eq(personal.correo, CUENTAS_DEMO.firmante.correo))

    expect(admin).toMatchObject({ rol: 'admin', estadoCuenta: 'aprobada' })
    const historial = await baseDePruebas().select().from(historialEstado)
    expect(historial.every(({ personalId }) => personalId === admin.id)).toBe(true)
    const registrados = await baseDePruebas().select().from(alquileres)
    expect(registrados.every(({ registradoPor }) => registradoPor === admin.id)).toBe(true)
  })

  it('deja equipos en cada estado físico, con MIN-001 y ELE-003 fuera de servicio en el taller', async () => {
    await cargar()

    expect(await equiposPorEstado()).toEqual({
      disponible: [
        'COM-001',
        'COM-002',
        'COM-003',
        'CON-001',
        'CON-002',
        'CON-003',
        'ENE-003',
        'ENE-004',
        'EXC-001',
        'EXC-002',
        'RET-001',
        'RET-002',
      ],
      alquilado: ['CON-004', 'ELE-001', 'ELE-002', 'ENE-002'],
      en_mantenimiento: ['COM-004', 'ENE-001'],
      fuera_de_servicio: ['ELE-003', 'MIN-001'],
    })

    const bajas = await baseDePruebas()
      .select()
      .from(historialEstado)
      .where(eq(historialEstado.estadoNuevo, 'fuera_de_servicio'))
    expect(bajas).toHaveLength(2)
    for (const baja of bajas) {
      expect(baja).toMatchObject({ estadoAnterior: 'disponible', ubicacion: 'Taller' })
    }
  })

  it('guarda tarifas diarias en lempiras con 2 decimales', async () => {
    await cargar()

    const [excavadora] = await baseDePruebas()
      .select()
      .from(equipos)
      .where(eq(equipos.codigoInterno, 'EXC-001'))
    expect(excavadora.tarifaDiaria).toBe('8500.00')
  })

  it('usa teléfonos de Honduras ficticios: +504 seguido de 0000, que no se asigna', async () => {
    await cargar()

    const telefonos = [
      ...(await baseDePruebas().select({ telefono: clientes.telefono }).from(clientes)),
      ...(await baseDePruebas().select({ telefono: personal.telefono }).from(personal)),
    ].map(({ telefono }) => telefono)
    expect(telefonos).toHaveLength(13)
    for (const telefono of telefonos) expect(telefono).toMatch(/^\+5040000\d{4}$/)
  })

  it('reutiliza una categoría que ya existe con otras mayúsculas', async () => {
    const existente = await crearCategoria({ nombre: 'compactación' })

    await expect(cargar()).resolves.toMatchObject({ categorias: 4, equipos: 20 })
    const compactacion = await baseDePruebas()
      .select()
      .from(equipos)
      .where(eq(equipos.categoriaId, existente.id))
    expect(compactacion).toHaveLength(4)
  })
})

describe('cargarDemo: alquileres, facturas y mantenimiento', () => {
  it('crea un alquiler por cliente en todos los estados, uno de ellos vencido', async () => {
    await expect(cargar()).resolves.toMatchObject({ alquileres: 10 })

    const { datos } = await listarAlquileres(baseDePruebas(), { pagina: 1, limite: 100 })
    const cuantos = (estado: string) => datos.filter((a) => a.estado === estado).length
    expect(cuantos('reservado')).toBe(2)
    expect(cuantos('entregado')).toBe(3)
    expect(cuantos('devuelto')).toBe(4)
    expect(cuantos('cancelado')).toBe(1)
    expect(datos.filter(({ vencido }) => vencido)).toHaveLength(1)
    expect(new Set(datos.map(({ clienteId }) => clienteId)).size).toBe(10)
  })

  it('calcula las fechas respecto a hoy: reservas de hoy y futuras, vencidos y devoluciones de mañana', async () => {
    await cargar()
    const lineas = await baseDePruebas().select().from(lineasAlquiler)

    expect(lineas.some((l) => l.estado === 'reservada' && l.fechaInicio > hoy)).toBe(true)
    expect(lineas.some((l) => l.estado === 'reservada' && l.fechaInicio === hoy)).toBe(true)
    expect(await lineasQueVencenManana(baseDePruebas(), hoy)).toHaveLength(1)
    expect(await lineasVencidas(baseDePruebas(), hoy)).toHaveLength(2)
  })

  it('incluye alquileres con líneas de fechas distintas', async () => {
    await cargar()
    const lineas = await baseDePruebas().select().from(lineasAlquiler)

    const iniciosPorAlquiler = new Map<number, Set<string>>()
    for (const { alquilerId, fechaInicio } of lineas) {
      const inicios = iniciosPorAlquiler.get(alquilerId) ?? new Set<string>()
      iniciosPorAlquiler.set(alquilerId, inicios.add(fechaInicio))
    }
    const conFechasDistintas = [...iniciosPorAlquiler.values()].filter(({ size }) => size > 1)
    expect(conFechasDistintas.length).toBeGreaterThanOrEqual(1)
  })

  it('emite una factura por alquiler devuelto: una pagada, una con saldo, una sin pagos y una anulada', async () => {
    await expect(cargar()).resolves.toMatchObject({ facturas: 4, pagos: 2 })

    const emitidas = await baseDePruebas().select().from(facturas)
    const cobrado = new Map<number, number>()
    for (const { facturaId, monto } of await baseDePruebas().select().from(pagos)) {
      cobrado.set(facturaId, (cobrado.get(facturaId) ?? 0) + Number(monto))
    }
    const vigentes = emitidas.filter(({ anuladaEn }) => anuladaEn === null)
    const saldo = ({ id, total }: (typeof emitidas)[number]) =>
      Number(total) - (cobrado.get(id) ?? 0)

    expect(emitidas).toHaveLength(4)
    expect(emitidas.filter(({ anuladaEn }) => anuladaEn !== null)).toHaveLength(1)
    expect(vigentes.filter((f) => saldo(f) === 0)).toHaveLength(1)
    expect(vigentes.filter((f) => saldo(f) > 0 && cobrado.has(f.id))).toHaveLength(1)
    expect(vigentes.filter((f) => !cobrado.has(f.id))).toHaveLength(1)
  })

  it('deja órdenes de mantenimiento abiertas y una cerrada con su coste', async () => {
    await expect(cargar()).resolves.toMatchObject({ ordenes: 3 })

    const ordenes = await baseDePruebas().select().from(ordenesMantenimiento)
    expect(ordenes.filter(({ fechaCierre }) => fechaCierre === null)).toHaveLength(2)
    const cerradas = ordenes.filter(({ fechaCierre }) => fechaCierre !== null)
    expect(cerradas).toHaveLength(1)
    expect(Number(cerradas[0].costo)).toBeGreaterThan(0)
  })

  it('el dashboard y los cuatro reportes muestran datos', async () => {
    await cargar()
    const cookie = await sesionDelAdmin()
    const get = (url: string, consulta: Record<string, string> = {}) =>
      request(crearAppDePrueba()).get(url).query(consulta).set('Cookie', cookie)
    const mes = hoy.slice(0, 7)

    const dashboard = await get('/api/dashboard')
    expect(dashboard.status).toBe(200)
    expect(dashboard.body.vencidos).toHaveLength(2)
    expect(dashboard.body.hoy.entregas).not.toHaveLength(0)
    expect(dashboard.body.hoy.devoluciones).not.toHaveLength(0)
    expect(dashboard.body.manana.entregas).not.toHaveLength(0)
    expect(dashboard.body.manana.devoluciones).not.toHaveLength(0)

    const utilizacion = await get('/api/reportes/utilizacion', { desde: `${mes}-01`, hasta: hoy })
    expect(utilizacion.status).toBe(200)
    const dias = utilizacion.body.datos.map(
      (fila: { diasAlquilados: number }) => fila.diasAlquilados,
    )
    expect(Math.max(...dias)).toBeGreaterThan(0)

    const ingresos = await get('/api/reportes/ingresos', { desde: mes, hasta: mes })
    expect(ingresos.status).toBe(200)
    expect(ingresos.body.totales.facturas).toBe(3)
    expect(Number(ingresos.body.totales.cobrado)).toBeGreaterThan(0)

    const vencidos = await get('/api/reportes/vencidos')
    expect(vencidos.status).toBe(200)
    expect(vencidos.body.datos).toHaveLength(2)

    const mantenimiento = await get('/api/reportes/mantenimiento', { desde: mes, hasta: mes })
    expect(mantenimiento.status).toBe(200)
    expect(mantenimiento.body.enMantenimiento).toHaveLength(2)
    expect(Number(mantenimiento.body.costeTotal)).toBeGreaterThan(0)
  })

  it('con un teléfono verificado, lo usa en los clientes que reciben mensajes; los demás siguen ficticios', async () => {
    const telefonoVerificado = '+50499990000'
    await cargar({ telefonoVerificado })

    const conMensajes = new Set(
      [
        ...(await lineasQueVencenManana(baseDePruebas(), hoy)),
        ...(await lineasVencidas(baseDePruebas(), hoy)),
      ].map(({ clienteId }) => clienteId),
    )
    expect(conMensajes.size).toBe(2)
    for (const { id, telefono } of await baseDePruebas().select().from(clientes)) {
      if (conMensajes.has(id)) expect(telefono).toBe(telefonoVerificado)
      else expect(telefono).toMatch(/^\+5040000\d{4}$/)
    }
  })
})

describe('cargarDemo: repetirla', () => {
  it('no duplica nada ni falla', async () => {
    await cargar()
    const antes = await filasPorTabla()

    await expect(cargar()).resolves.toEqual({
      personal: 0,
      categorias: 0,
      equipos: 0,
      clientes: 0,
      alquileres: 0,
      facturas: 0,
      pagos: 0,
      ordenes: 0,
    })
    expect(await filasPorTabla()).toEqual(antes)
  })
})
