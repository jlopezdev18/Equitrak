// Datos de demostración (JOS-63): personal, catálogo, estado de los equipos,
// clientes, alquileres en todos sus estados, facturas y órdenes de mantenimiento.
// Los nombres, documentos y teléfonos son inventados. Cómo ejecutarlo, también en
// una branch de Neon, y las cuentas de demo: docs/datos-demo.md.
//
// Todo se crea con los `service` de cada módulo, a través de su index.ts (ADR 0001),
// para respetar sus reglas: la restricción de solapes, el historial de estados y la
// numeración de facturas. Las fechas se calculan respecto a hoy en Tegucigalpa, así
// que la demo siempre tiene reservas futuras, entregas de hoy y alquileres vencidos.
import { randomUUID } from 'node:crypto'
import {
  aperturaOrdenSchema,
  cierreOrdenSchema,
  clienteSchema,
  devolucionSchema,
  equipoSchema,
  hoyEnTegucigalpa,
  pagoSchema,
  nuevoEmpleadoSchema,
  registroSchema,
  sumarDias,
  type Alquiler,
  type CondicionDevolucion,
  type MetodoPago,
  type TipoMantenimiento,
  type ValoresCliente,
  type ValoresEquipo,
} from '@equitrak/shared'
import {
  cancelarAlquiler,
  clientesConAlquileres,
  crearReserva,
  equiposConEstadoMostrado,
  estadosMostrados,
  registrarDevolucion,
  registrarEntrega,
} from '../modules/alquileres/index.ts'
import { crearAdmin, crearEmpleado, registrarCuenta } from '../modules/auth/index.ts'
import {
  crearCategoria,
  darDeAltaEquipo,
  listarCategorias,
  obtenerTodosLosEquipos,
  type Dependencias,
} from '../modules/catalogo/index.ts'
import { obtenerClientesActivos, registrarCliente } from '../modules/clientes/index.ts'
import { anularFactura, registrarPago } from '../modules/facturacion/index.ts'
import { abrirOrden, cerrarOrden, listarOrdenes } from '../modules/mantenimiento/index.ts'
import {
  cambiarEstado,
  obtenerEstadosFisicos,
  registrarAlta,
} from '../modules/seguimiento/index.ts'
import type { Db } from '../shared/db.ts'
import { ErrorApp } from '../shared/errors.ts'

/**
 * Cuentas del personal de la demo. Los teléfonos empiezan por 0000, que no se
 * asigna en Honduras, así que ningún SMS llega a una persona real.
 */
export const CUENTAS_DEMO = {
  /**
   * Admin que da de alta los equipos y firma su historial. Su contraseña es
   * aleatoria y no se guarda: nadie inicia sesión con él.
   */
  firmante: {
    nombreCompleto: 'Administración Equitrak (demo)',
    correo: 'admin.demo@example.com',
    telefono: '+50400000001',
  },
  /** Empleado aprobado. La contraseña es de demo, pública y documentada. */
  empleado: {
    nombreCompleto: 'Karla Sofía Mendoza (demo)',
    correo: 'empleado.demo@example.com',
    telefono: '+50400000002',
    contrasena: 'demo-empleado-2026',
  },
  /** Admin pendiente de aprobación, como queda el registro, para aprobarla o rechazarla en la demo. */
  pendiente: {
    nombreCompleto: 'Óscar Daniel Flores (demo)',
    correo: 'pendiente.demo@example.com',
    telefono: '+50400000003',
    contrasena: 'demo-pendiente-2026',
  },
} as const

/** Ubicación de los equipos fuera de servicio. */
const TALLER = 'Taller'

const CATEGORIAS = [
  'Movimiento de tierra',
  'Compactación',
  'Concreto',
  'Elevación',
  'Energía y bombeo',
]

interface EquipoDemo {
  codigo: string
  serie: string
  nombre: string
  categoria: (typeof CATEGORIAS)[number]
  /** Tarifa diaria en lempiras. */
  tarifa: string
  /** Pasa a fuera de servicio después del alta, con esta nota. */
  fueraDeServicio?: string
}

const EQUIPOS: EquipoDemo[] = [
  {
    codigo: 'EXC-001',
    serie: 'CAT320-7841',
    nombre: 'Excavadora CAT 320',
    categoria: 'Movimiento de tierra',
    tarifa: '8500.00',
  },
  {
    codigo: 'EXC-002',
    serie: 'CAT320-7902',
    nombre: 'Excavadora CAT 320',
    categoria: 'Movimiento de tierra',
    tarifa: '8500.00',
  },
  {
    codigo: 'RET-001',
    serie: 'JD310L-5521',
    nombre: 'Retroexcavadora John Deere 310L',
    categoria: 'Movimiento de tierra',
    tarifa: '6000.00',
  },
  {
    codigo: 'RET-002',
    serie: 'CAT416-3310',
    nombre: 'Retroexcavadora CAT 416',
    categoria: 'Movimiento de tierra',
    tarifa: '6200.00',
  },
  {
    codigo: 'MIN-001',
    serie: 'BOB-S650-1187',
    nombre: 'Minicargador Bobcat S650',
    categoria: 'Movimiento de tierra',
    tarifa: '3500.00',
    fueraDeServicio: 'Fuga en el cilindro hidráulico del brazo; en espera de repuesto.',
  },
  {
    codigo: 'COM-001',
    serie: 'DYN-CA25-0412',
    nombre: 'Compactadora de rodillo Dynapac CA25',
    categoria: 'Compactación',
    tarifa: '4500.00',
  },
  {
    codigo: 'COM-002',
    serie: 'WN-AP1840-2290',
    nombre: 'Placa compactadora Wacker AP1840',
    categoria: 'Compactación',
    tarifa: '900.00',
  },
  {
    codigo: 'COM-003',
    serie: 'WN-AP1840-2291',
    nombre: 'Placa compactadora Wacker AP1840',
    categoria: 'Compactación',
    tarifa: '900.00',
  },
  {
    codigo: 'COM-004',
    serie: 'WN-BS60-1408',
    nombre: 'Apisonador Wacker BS60',
    categoria: 'Compactación',
    tarifa: '750.00',
  },
  {
    codigo: 'CON-001',
    serie: 'MX350-8812',
    nombre: 'Mezcladora de concreto de 1 saco',
    categoria: 'Concreto',
    tarifa: '700.00',
  },
  {
    codigo: 'CON-002',
    serie: 'MX350-8813',
    nombre: 'Mezcladora de concreto de 1 saco',
    categoria: 'Concreto',
    tarifa: '700.00',
  },
  {
    codigo: 'CON-003',
    serie: 'VIB-H45-3021',
    nombre: 'Vibrador de concreto a gasolina',
    categoria: 'Concreto',
    tarifa: '450.00',
  },
  {
    codigo: 'CON-004',
    serie: 'CRT-14-0907',
    nombre: 'Cortadora de concreto de 14 pulgadas',
    categoria: 'Concreto',
    tarifa: '1100.00',
  },
  {
    codigo: 'ELE-001',
    serie: 'GEN-GS1930-6620',
    nombre: 'Plataforma de tijera Genie GS-1930',
    categoria: 'Elevación',
    tarifa: '2800.00',
  },
  {
    codigo: 'ELE-002',
    serie: 'JLG-450AJ-1175',
    nombre: 'Brazo articulado JLG 450AJ',
    categoria: 'Elevación',
    tarifa: '5200.00',
  },
  {
    codigo: 'ELE-003',
    serie: 'TOY-8FGU25-4410',
    nombre: 'Montacargas Toyota 8FGU25',
    categoria: 'Elevación',
    tarifa: '3000.00',
    fueraDeServicio: 'Mástil dañado; pendiente de evaluación del fabricante.',
  },
  {
    codigo: 'ENE-001',
    serie: 'HON-EU7000-3381',
    nombre: 'Generador Honda EU7000',
    categoria: 'Energía y bombeo',
    tarifa: '1200.00',
  },
  {
    codigo: 'ENE-002',
    serie: 'CAT-XQ60-0215',
    nombre: 'Generador diésel CAT XQ60',
    categoria: 'Energía y bombeo',
    tarifa: '3800.00',
  },
  {
    codigo: 'ENE-003',
    serie: 'HON-WB30-7754',
    nombre: 'Bomba de agua Honda WB30 de 3 pulgadas',
    categoria: 'Energía y bombeo',
    tarifa: '600.00',
  },
  {
    codigo: 'ENE-004',
    serie: 'ATL-XAS185-1029',
    nombre: 'Compresor de aire Atlas Copco XAS 185',
    categoria: 'Energía y bombeo',
    tarifa: '2500.00',
  },
]

const CLIENTES: ValoresCliente[] = [
  {
    nombre: 'Constructora Valle Sula S. de R.L.',
    tipo: 'empresa',
    documento: '05019010123451',
    telefono: '+504 0000-0101',
    direccion: 'Barrio Río de Piedras, 21 avenida, San Pedro Sula',
  },
  {
    nombre: 'Inversiones y Obras Morazán S.A.',
    tipo: 'empresa',
    documento: '08019005234562',
    telefono: '+504 0000-0202',
    direccion: 'Colonia Palmira, avenida República de Chile, Tegucigalpa',
  },
  {
    nombre: 'Ingeniería Atlántida S. de R.L.',
    tipo: 'empresa',
    documento: '01019012345673',
    telefono: '+504 0000-0303',
    direccion: 'Barrio El Centro, avenida San Isidro, La Ceiba',
  },
  {
    nombre: 'Desarrollos Comayagua S.A.',
    tipo: 'empresa',
    documento: '03019015456784',
    telefono: '+504 0000-0404',
    direccion: 'Barrio Arriba, Comayagua',
  },
  {
    nombre: 'Municipalidad de Villanueva (demo)',
    tipo: 'empresa',
    documento: '05069000567895',
    telefono: '+504 0000-0505',
    direccion: 'Centro, Villanueva, Cortés',
  },
  {
    nombre: 'María Fernanda Rivera',
    tipo: 'persona',
    documento: '0501198512345',
    telefono: '+504 0000-0606',
    direccion: 'Colonia Jardines del Valle, San Pedro Sula',
  },
  {
    nombre: 'Juan Carlos Mejía',
    tipo: 'persona',
    documento: '0801197923456',
    telefono: '+504 0000-0707',
    direccion: 'Colonia Kennedy, Tegucigalpa',
  },
  {
    nombre: 'Ana Lucía Paz',
    tipo: 'persona',
    documento: '0101199034567',
    telefono: '+504 0000-0808',
    direccion: 'Barrio La Isla, La Ceiba',
  },
  {
    nombre: 'Luis Alberto Castillo',
    tipo: 'persona',
    documento: '0506198845678',
    telefono: '+504 0000-0909',
    direccion: 'Colonia Los Álamos, Choloma',
  },
  {
    nombre: 'Rosa Elena Zelaya',
    tipo: 'persona',
    documento: '0301199256789',
    telefono: '+504 0000-1010',
    direccion: 'Barrio San Sebastián, Comayagua',
  },
]

/** Línea de un alquiler de la demo. Las fechas son días desde hoy: -2 es anteayer. */
interface LineaDemo {
  equipo: string
  desde: number
  hasta: number
  /** Se entrega hoy; si además se devuelve, hoy, en esa condición. */
  entregar?: boolean
  devolver?: { condicion: CondicionDevolucion; nota?: string }
}

/** Qué se hace con la factura que se emite al devolver la última línea. */
interface FacturaDemo {
  pago?: { parte: 'total' | 'mitad'; metodo: MetodoPago }
  /** Motivo con el que el admin la anula. */
  anular?: string
}

interface AlquilerDemo {
  /** Documento del cliente: cada cliente de la demo tiene un solo alquiler. */
  cliente: string
  obra: string
  lineas: LineaDemo[]
  cancelar?: boolean
  factura?: FacturaDemo
  /** Recibe un recordatorio o un aviso de vencimiento: usa el teléfono verificado. */
  recibeMensajes?: boolean
}

/** Un alquiler por cliente, en todos los estados (ADR 0013), en este orden. */
const ALQUILERES: AlquilerDemo[] = [
  {
    // Reservado, con líneas de fechas distintas.
    cliente: '05019010123451',
    obra: 'Bodega industrial, bulevar del Norte, San Pedro Sula',
    lineas: [
      { equipo: 'EXC-001', desde: 2, hasta: 9 },
      { equipo: 'COM-001', desde: 3, hasta: 6 },
    ],
  },
  {
    // Entregado y vencido: dos equipos que ya debían haber vuelto.
    cliente: '08019005234562',
    obra: 'Edificio de apartamentos, colonia Palmira, Tegucigalpa',
    lineas: [
      { equipo: 'ENE-002', desde: -8, hasta: -2, entregar: true },
      { equipo: 'CON-004', desde: -8, hasta: -1, entregar: true },
    ],
    recibeMensajes: true,
  },
  {
    // Devuelto y pagado.
    cliente: '01019012345673',
    obra: 'Muelle de carga, La Ceiba',
    lineas: [
      {
        equipo: 'RET-002',
        desde: -6,
        hasta: 0,
        entregar: true,
        devolver: { condicion: 'buen_estado' },
      },
      {
        equipo: 'COM-002',
        desde: -6,
        hasta: 0,
        entregar: true,
        devolver: { condicion: 'buen_estado' },
      },
    ],
    factura: { pago: { parte: 'total', metodo: 'transferencia' } },
  },
  {
    // Devuelto con 2 días de retraso; la factura tiene saldo.
    cliente: '03019015456784',
    obra: 'Urbanización Villas de Comayagua',
    lineas: [
      {
        equipo: 'EXC-002',
        desde: -7,
        hasta: -2,
        entregar: true,
        devolver: { condicion: 'buen_estado' },
      },
    ],
    factura: { pago: { parte: 'mitad', metodo: 'efectivo' } },
  },
  {
    // Devuelto, con la factura anulada.
    cliente: '05069000567895',
    obra: 'Bacheo de calles del centro, Villanueva',
    lineas: [
      {
        equipo: 'COM-003',
        desde: -3,
        hasta: 0,
        entregar: true,
        devolver: { condicion: 'buen_estado' },
      },
    ],
    factura: { anular: 'El cliente pidió facturar la obra a nombre de otra empresa.' },
  },
  {
    // Entregado, vence mañana: recibe el recordatorio.
    cliente: '0501198512345',
    obra: 'Remodelación de vivienda, Jardines del Valle',
    lineas: [{ equipo: 'ELE-001', desde: -3, hasta: 1, entregar: true }],
    recibeMensajes: true,
  },
  {
    // Entregado en parte: una línea vuelve hoy y la otra se entrega mañana.
    cliente: '0801197923456',
    obra: 'Ampliación de local comercial, colonia Kennedy',
    lineas: [
      { equipo: 'ELE-002', desde: -2, hasta: 0, entregar: true },
      { equipo: 'CON-001', desde: 1, hasta: 4 },
    ],
  },
  {
    // Devuelto con daños: el equipo queda en mantenimiento y la factura, sin pagos.
    cliente: '0101199034567',
    obra: 'Instalación eléctrica de bodega, La Ceiba',
    lineas: [
      {
        equipo: 'ENE-001',
        desde: -4,
        hasta: 0,
        entregar: true,
        devolver: { condicion: 'con_danos', nota: 'No arranca: falla en el arrancador.' },
      },
    ],
  },
  {
    // Cancelado antes de la entrega.
    cliente: '0506198845678',
    obra: 'Muro perimetral, Choloma',
    lineas: [{ equipo: 'CON-002', desde: 5, hasta: 8 }],
    cancelar: true,
  },
  {
    // Reservado: se entrega hoy.
    cliente: '0301199256789',
    obra: 'Pavimentación de acceso, Comayagua',
    lineas: [{ equipo: 'RET-001', desde: 0, hasta: 4 }],
  },
]

interface OrdenDemo {
  equipo: string
  tipo: TipoMantenimiento
  descripcion: string
  /** Coste con el que se cierra hoy; sin él, la orden queda abierta. */
  costo?: string
}

/** Órdenes de mantenimiento, abiertas y cerradas, después de los alquileres. */
const ORDENES: OrdenDemo[] = [
  {
    // El generador que volvió con daños.
    equipo: 'ENE-001',
    tipo: 'correctiva',
    descripcion: 'Revisar y cambiar el arrancador del generador.',
  },
  {
    equipo: 'COM-004',
    tipo: 'preventiva',
    descripcion: 'Cambio de aceite y revisión del pisón cada 100 horas.',
  },
  {
    equipo: 'ENE-004',
    tipo: 'preventiva',
    descripcion: 'Servicio de 500 horas: filtros, aceite y correas.',
    costo: '1850.00',
  },
]

/** Filas nuevas de cada tabla; en una segunda ejecución todas son 0. */
export interface DemoCargada {
  personal: number
  categorias: number
  equipos: number
  clientes: number
  alquileres: number
  facturas: number
  pagos: number
  ordenes: number
}

export interface OpcionesDemo {
  /**
   * Teléfono que puede recibir mensajes, como el número verificado del sandbox
   * de Twilio. Lo usan los clientes de la demo que reciben un recordatorio o un
   * aviso de vencimiento, si se registran en esta ejecución; sin él, todos los
   * teléfonos son ficticios.
   */
  telefonoVerificado?: string
}

/**
 * Ejecuta un alta de un `service`. Si responde que el dato ya existe, con alguno
 * de los códigos de error dados, devuelve null en lugar de fallar: así la demo
 * se puede repetir sin duplicar nada.
 */
async function siNoExiste<T>(codigos: string[], alta: () => Promise<T>): Promise<T | null> {
  try {
    return await alta()
  } catch (error) {
    if (error instanceof ErrorApp && codigos.includes(error.codigo)) return null
    throw error
  }
}

/** Crea una cuenta como en el formulario de registro: un admin pendiente de aprobación. */
function registrar(db: Db, cuenta: (typeof CUENTAS_DEMO)['pendiente']) {
  const datos = registroSchema.parse({
    name: cuenta.nombreCompleto,
    email: cuenta.correo,
    phone: cuenta.telefono,
    password: cuenta.contrasena,
    passwordConfirm: cuenta.contrasena,
    terms: true,
  })
  return siNoExiste(['CORREO_REGISTRADO', 'TELEFONO_REGISTRADO'], () => registrarCuenta(db, datos))
}

/** Crea el empleado como lo hace un admin desde «Personal»: queda aprobado. */
function crearEmpleadoDemo(db: Db, cuenta: (typeof CUENTAS_DEMO)['empleado']) {
  const datos = nuevoEmpleadoSchema.parse({
    name: cuenta.nombreCompleto,
    phone: cuenta.telefono,
    email: cuenta.correo,
    password: cuenta.contrasena,
    passwordConfirm: cuenta.contrasena,
  })
  return siNoExiste(['CORREO_REGISTRADO', 'TELEFONO_REGISTRADO'], () => crearEmpleado(db, datos))
}

/** El personal de la demo. Devuelve el id del admin que firma el historial y las cuentas nuevas. */
async function cargarPersonal(db: Db): Promise<{ firmanteId: number; nuevas: number }> {
  const { firmante, pendiente } = CUENTAS_DEMO
  const admin = await crearAdmin(db, { ...firmante, contrasena: randomUUID() })

  const empleado = await crearEmpleadoDemo(db, CUENTAS_DEMO.empleado)
  const nuevaPendiente = await registrar(db, pendiente)

  const nuevas = [admin.creada, empleado, nuevaPendiente].filter(Boolean).length
  return { firmanteId: admin.cuenta.id, nuevas }
}

/** Crea las categorías que falten y devuelve el id de cada una por su nombre en minúsculas. */
async function cargarCategorias(db: Db): Promise<{ ids: Map<string, number>; nuevas: number }> {
  let nuevas = 0
  for (const nombre of CATEGORIAS) {
    if (await siNoExiste(['CATEGORIA_REPETIDA'], () => crearCategoria(db, { nombre }))) nuevas++
  }
  // El nombre es único sin distinguir mayúsculas: una categoría que ya existía se reutiliza.
  const ids = new Map(
    (await listarCategorias(db)).map(({ id, nombre }) => [nombre.toLowerCase(), id]),
  )
  return { ids, nuevas }
}

/** Lo que catálogo necesita de seguimiento y de alquileres, ensamblado como en app.ts. */
const dependenciasCatalogo: Dependencias = {
  registrarAlta,
  obtenerEstadosFisicos,
  estadosMostrados,
  equiposConEstadoMostrado,
}

/** Da de alta los equipos que falten, a nombre del firmante. Devuelve cuántos son nuevos. */
async function cargarEquipos(
  db: Db,
  idsCategoria: Map<string, number>,
  firmanteId: number,
): Promise<number> {
  let nuevos = 0
  for (const equipo of EQUIPOS) {
    const categoriaId = idsCategoria.get(equipo.categoria.toLowerCase())
    if (!categoriaId) throw new Error(`No existe la categoría ${equipo.categoria}.`)
    const valores: ValoresEquipo = {
      categoriaId,
      codigoInterno: equipo.codigo,
      numeroSerie: equipo.serie,
      nombre: equipo.nombre,
      tarifaDiaria: equipo.tarifa,
    }
    const alta = await siNoExiste(['CODIGO_REPETIDO', 'SERIE_REPETIDA'], () =>
      darDeAltaEquipo(db, dependenciasCatalogo, equipoSchema.parse(valores), firmanteId),
    )
    if (!alta) continue

    nuevos++
    if (equipo.fueraDeServicio) {
      const nota = equipo.fueraDeServicio
      await db.transaction((tx) =>
        cambiarEstado(tx, {
          equipoId: alta.id,
          estadoNuevo: 'fuera_de_servicio',
          ubicacion: TALLER,
          nota,
          personalId: firmanteId,
        }),
      )
    }
  }
  return nuevos
}

/** Documentos de los clientes que reciben un recordatorio o un aviso de vencimiento. */
const CLIENTES_CON_MENSAJES = new Set(
  ALQUILERES.filter(({ recibeMensajes }) => recibeMensajes).map(({ cliente }) => cliente),
)

/** Registra los clientes que falten. Devuelve cuántos son nuevos. */
async function cargarClientes(db: Db, { telefonoVerificado }: OpcionesDemo): Promise<number> {
  let nuevos = 0
  for (const valores of CLIENTES) {
    const telefono =
      telefonoVerificado && CLIENTES_CON_MENSAJES.has(valores.documento)
        ? telefonoVerificado
        : valores.telefono
    const datos = clienteSchema.parse({ ...valores, telefono })
    if (await siNoExiste(['DOCUMENTO_REGISTRADO'], () => registrarCliente(db, datos))) nuevos++
  }
  return nuevos
}

/** La mitad de un importe en lempiras, redondeada al centavo. */
function mitad(importe: string): string {
  return (Math.round(Number(importe) * 100) / 2 / 100).toFixed(2)
}

/** Paga o anula la factura emitida al devolver el alquiler. Devuelve cuántos pagos registró. */
async function gestionarFactura(
  db: Db,
  alquiler: Alquiler,
  { pago, anular }: FacturaDemo,
  firmanteId: number,
): Promise<number> {
  const factura = alquiler.factura
  if (!factura) throw new Error(`El alquiler n.º ${alquiler.id} no tiene factura.`)
  if (anular) await anularFactura(db, factura.id, { motivo: anular }, firmanteId)
  if (!pago) return 0

  const monto = pago.parte === 'total' ? factura.total : mitad(factura.total)
  await registrarPago(db, factura.id, pagoSchema.parse({ monto, metodo: pago.metodo }), firmanteId)
  return 1
}

/** Cuántas filas nuevas deja un alquiler de la demo en cada tabla. */
interface Operaciones {
  facturas: number
  pagos: number
}

/**
 * Crea el alquiler como lo haría el personal: la reserva, las entregas y las
 * devoluciones de hoy, la cancelación y lo que se hace con la factura. La
 * reserva se pide con fechas que pueden haber empezado ya: es el alquiler que
 * se reservó días atrás, y la regla de no reservar en el pasado es del
 * formulario (`reservaSchema`), no del service.
 */
async function cargarAlquiler(
  db: Db,
  demo: AlquilerDemo,
  clienteId: number,
  equipos: Map<string, number>,
  firmanteId: number,
): Promise<Operaciones> {
  const hoy = hoyEnTegucigalpa()
  const idDelEquipo = (codigo: string) => {
    const id = equipos.get(codigo)
    if (!id) throw new Error(`No existe el equipo ${codigo}.`)
    return id
  }

  let alquiler = await crearReserva(
    db,
    {
      clienteId,
      obra: demo.obra,
      lineas: demo.lineas.map(({ equipo, desde, hasta }) => ({
        equipoId: idDelEquipo(equipo),
        fechaInicio: sumarDias(hoy, desde),
        fechaFin: sumarDias(hoy, hasta),
      })),
    },
    firmanteId,
  )
  // crearReserva devuelve las líneas en el orden en que se pidieron.
  const lineas = demo.lineas.map((linea, indice) => ({ ...linea, id: alquiler.lineas[indice].id }))

  for (const { id, entregar } of lineas) {
    if (entregar) {
      alquiler = await registrarEntrega(db, { alquilerId: alquiler.id, lineaId: id }, firmanteId)
    }
  }
  for (const { id, devolver } of lineas) {
    if (devolver) {
      alquiler = await registrarDevolucion(
        db,
        { alquilerId: alquiler.id, lineaId: id },
        devolucionSchema.parse(devolver),
        firmanteId,
      )
    }
  }
  if (demo.cancelar) await cancelarAlquiler(db, alquiler.id, firmanteId)

  const facturas = alquiler.factura ? 1 : 0
  const pagos = demo.factura ? await gestionarFactura(db, alquiler, demo.factura, firmanteId) : 0
  return { facturas, pagos }
}

/**
 * Crea el alquiler de cada cliente de la demo que aún no tenga ninguno: así se
 * puede repetir sin duplicar nada. Si un alquiler falla a medias, la siguiente
 * ejecución no lo completa, porque su cliente ya tiene uno.
 */
async function cargarAlquileres(
  db: Db,
  firmanteId: number,
): Promise<Operaciones & { alquileres: number }> {
  const [clientes, conAlquileres, equipos] = await Promise.all([
    obtenerClientesActivos(db),
    clientesConAlquileres(db),
    obtenerTodosLosEquipos(db),
  ])
  const idDelCliente = new Map(clientes.map(({ documento, id }) => [documento, id]))
  const yaTienen = new Set(conAlquileres.map(({ id }) => id))
  const idDelEquipo = new Map(equipos.map(({ codigoInterno, id }) => [codigoInterno, id]))

  const cargado = { alquileres: 0, facturas: 0, pagos: 0 }
  for (const demo of ALQUILERES) {
    const clienteId = idDelCliente.get(demo.cliente)
    if (!clienteId) throw new Error(`No existe el cliente con documento ${demo.cliente}.`)
    if (yaTienen.has(clienteId)) continue

    const { facturas, pagos } = await cargarAlquiler(db, demo, clienteId, idDelEquipo, firmanteId)
    cargado.alquileres++
    cargado.facturas += facturas
    cargado.pagos += pagos
  }
  return cargado
}

/**
 * Abre las órdenes de mantenimiento de los equipos que aún no tengan ninguna y
 * cierra hoy las que llevan coste. Devuelve cuántas son nuevas.
 */
async function cargarOrdenes(db: Db, firmanteId: number): Promise<number> {
  const equipos = await obtenerTodosLosEquipos(db)
  const idDelEquipo = new Map(equipos.map(({ codigoInterno, id }) => [codigoInterno, id]))

  let nuevas = 0
  for (const { equipo, tipo, descripcion, costo } of ORDENES) {
    const equipoId = idDelEquipo.get(equipo)
    if (!equipoId) throw new Error(`No existe el equipo ${equipo}.`)
    const { total } = await listarOrdenes(db, { equipo: equipoId, pagina: 1, limite: 1 })
    if (total > 0) continue

    const datos = aperturaOrdenSchema.parse({ equipoId, tipo, descripcion })
    const orden = await abrirOrden(db, datos, firmanteId)
    if (costo) await cerrarOrden(db, orden.id, cierreOrdenSchema.parse({ costo }), firmanteId)
    nuevas++
  }
  return nuevas
}

/**
 * Carga los datos de demostración con los `service` de cada módulo. Se puede
 * repetir: lo que ya existe (por correo, nombre de categoría, código o serie de
 * equipo, documento de cliente, cliente con alquileres y equipo con órdenes) no
 * se vuelve a crear. No usa una transacción común, porque cada `service` abre la
 * suya; si algo falla a medias, se vuelve a ejecutar.
 */
export async function cargarDemo(db: Db, opciones: OpcionesDemo = {}): Promise<DemoCargada> {
  const personal = await cargarPersonal(db)
  const categorias = await cargarCategorias(db)
  const equipos = await cargarEquipos(db, categorias.ids, personal.firmanteId)
  const clientes = await cargarClientes(db, opciones)
  const operaciones = await cargarAlquileres(db, personal.firmanteId)
  const ordenes = await cargarOrdenes(db, personal.firmanteId)

  return {
    personal: personal.nuevas,
    categorias: categorias.nuevas,
    equipos,
    clientes,
    ...operaciones,
    ordenes,
  }
}
