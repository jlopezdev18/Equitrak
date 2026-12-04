// Datos de demostración (JOS-63): catálogo, estado de los equipos, clientes y el
// miembro del personal que firma el historial. Los nombres, documentos y
// teléfonos son inventados.
//
// Por ahora se insertan directamente, porque los `service` de cada módulo aún no
// existen. Los alquileres, las facturas y las órdenes de mantenimiento se añadirán
// con sus tarjetas, a través de sus `service`.
import { inArray, sql } from 'drizzle-orm'
import { personal } from '../modules/auth/schema.ts'
import { categorias, equipos } from '../modules/catalogo/schema.ts'
import { clientes } from '../modules/clientes/schema.ts'
import { estadosEquipo, historialEstado } from '../modules/seguimiento/schema.ts'
import type { Db } from '../shared/db.ts'

const DIA_MS = 24 * 60 * 60 * 1000

const BODEGA_SPS = 'Bodega central, San Pedro Sula'
const BODEGA_TGU = 'Bodega Tegucigalpa'
const TALLER = 'Taller, bodega central, San Pedro Sula'

/**
 * Firma el historial de la demo. Su contraseña no es un hash válido, así que no
 * puede iniciar sesión: es la convención de /etc/shadow para cuentas bloqueadas.
 */
const ADMIN_DEMO = {
  nombreCompleto: 'Administración Equitrak (demo)',
  correo: 'admin.demo@example.com',
  telefono: '+50499990000',
  rol: 'admin',
  estadoCuenta: 'aprobada',
  hashContrasena: '!',
} as const satisfies typeof personal.$inferInsert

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
  ubicacion: string
  /** Se marcó fuera de servicio hace unos días, con esta nota. */
  fueraDeServicio?: string
}

const EQUIPOS: EquipoDemo[] = [
  {
    codigo: 'EXC-001',
    serie: 'CAT320-7841',
    nombre: 'Excavadora CAT 320',
    categoria: 'Movimiento de tierra',
    tarifa: '8500.00',
    ubicacion: BODEGA_SPS,
  },
  {
    codigo: 'EXC-002',
    serie: 'CAT320-7902',
    nombre: 'Excavadora CAT 320',
    categoria: 'Movimiento de tierra',
    tarifa: '8500.00',
    ubicacion: BODEGA_TGU,
  },
  {
    codigo: 'RET-001',
    serie: 'JD310L-5521',
    nombre: 'Retroexcavadora John Deere 310L',
    categoria: 'Movimiento de tierra',
    tarifa: '6000.00',
    ubicacion: BODEGA_SPS,
  },
  {
    codigo: 'RET-002',
    serie: 'CAT416-3310',
    nombre: 'Retroexcavadora CAT 416',
    categoria: 'Movimiento de tierra',
    tarifa: '6200.00',
    ubicacion: BODEGA_TGU,
  },
  {
    codigo: 'MIN-001',
    serie: 'BOB-S650-1187',
    nombre: 'Minicargador Bobcat S650',
    categoria: 'Movimiento de tierra',
    tarifa: '3500.00',
    ubicacion: BODEGA_SPS,
    fueraDeServicio: 'Fuga en el cilindro hidráulico del brazo; en espera de repuesto.',
  },
  {
    codigo: 'COM-001',
    serie: 'DYN-CA25-0412',
    nombre: 'Compactadora de rodillo Dynapac CA25',
    categoria: 'Compactación',
    tarifa: '4500.00',
    ubicacion: BODEGA_SPS,
  },
  {
    codigo: 'COM-002',
    serie: 'WN-AP1840-2290',
    nombre: 'Placa compactadora Wacker AP1840',
    categoria: 'Compactación',
    tarifa: '900.00',
    ubicacion: BODEGA_SPS,
  },
  {
    codigo: 'COM-003',
    serie: 'WN-AP1840-2291',
    nombre: 'Placa compactadora Wacker AP1840',
    categoria: 'Compactación',
    tarifa: '900.00',
    ubicacion: BODEGA_TGU,
  },
  {
    codigo: 'COM-004',
    serie: 'WN-BS60-1408',
    nombre: 'Apisonador Wacker BS60',
    categoria: 'Compactación',
    tarifa: '750.00',
    ubicacion: BODEGA_SPS,
  },
  {
    codigo: 'CON-001',
    serie: 'MX350-8812',
    nombre: 'Mezcladora de concreto de 1 saco',
    categoria: 'Concreto',
    tarifa: '700.00',
    ubicacion: BODEGA_SPS,
  },
  {
    codigo: 'CON-002',
    serie: 'MX350-8813',
    nombre: 'Mezcladora de concreto de 1 saco',
    categoria: 'Concreto',
    tarifa: '700.00',
    ubicacion: BODEGA_TGU,
  },
  {
    codigo: 'CON-003',
    serie: 'VIB-H45-3021',
    nombre: 'Vibrador de concreto a gasolina',
    categoria: 'Concreto',
    tarifa: '450.00',
    ubicacion: BODEGA_SPS,
  },
  {
    codigo: 'CON-004',
    serie: 'CRT-14-0907',
    nombre: 'Cortadora de concreto de 14 pulgadas',
    categoria: 'Concreto',
    tarifa: '1100.00',
    ubicacion: BODEGA_SPS,
  },
  {
    codigo: 'ELE-001',
    serie: 'GEN-GS1930-6620',
    nombre: 'Plataforma de tijera Genie GS-1930',
    categoria: 'Elevación',
    tarifa: '2800.00',
    ubicacion: BODEGA_SPS,
  },
  {
    codigo: 'ELE-002',
    serie: 'JLG-450AJ-1175',
    nombre: 'Brazo articulado JLG 450AJ',
    categoria: 'Elevación',
    tarifa: '5200.00',
    ubicacion: BODEGA_TGU,
  },
  {
    codigo: 'ELE-003',
    serie: 'TOY-8FGU25-4410',
    nombre: 'Montacargas Toyota 8FGU25',
    categoria: 'Elevación',
    tarifa: '3000.00',
    ubicacion: BODEGA_SPS,
    fueraDeServicio: 'Mástil dañado; pendiente de evaluación del fabricante.',
  },
  {
    codigo: 'ENE-001',
    serie: 'HON-EU7000-3381',
    nombre: 'Generador Honda EU7000',
    categoria: 'Energía y bombeo',
    tarifa: '1200.00',
    ubicacion: BODEGA_SPS,
  },
  {
    codigo: 'ENE-002',
    serie: 'CAT-XQ60-0215',
    nombre: 'Generador diésel CAT XQ60',
    categoria: 'Energía y bombeo',
    tarifa: '3800.00',
    ubicacion: BODEGA_TGU,
  },
  {
    codigo: 'ENE-003',
    serie: 'HON-WB30-7754',
    nombre: 'Bomba de agua Honda WB30 de 3 pulgadas',
    categoria: 'Energía y bombeo',
    tarifa: '600.00',
    ubicacion: BODEGA_SPS,
  },
  {
    codigo: 'ENE-004',
    serie: 'ATL-XAS185-1029',
    nombre: 'Compresor de aire Atlas Copco XAS 185',
    categoria: 'Energía y bombeo',
    tarifa: '2500.00',
    ubicacion: BODEGA_SPS,
  },
]

const CLIENTES: (typeof clientes.$inferInsert)[] = [
  {
    nombre: 'Constructora Valle Sula S. de R.L.',
    tipo: 'empresa',
    documento: '05019010123451',
    telefono: '+50425500101',
    direccion: 'Barrio Río de Piedras, 21 avenida, San Pedro Sula',
  },
  {
    nombre: 'Inversiones y Obras Morazán S.A.',
    tipo: 'empresa',
    documento: '08019005234562',
    telefono: '+50422300202',
    direccion: 'Colonia Palmira, avenida República de Chile, Tegucigalpa',
  },
  {
    nombre: 'Ingeniería Atlántida S. de R.L.',
    tipo: 'empresa',
    documento: '01019012345673',
    telefono: '+50424400303',
    direccion: 'Barrio El Centro, avenida San Isidro, La Ceiba',
  },
  {
    nombre: 'Desarrollos Comayagua S.A.',
    tipo: 'empresa',
    documento: '03019015456784',
    telefono: '+50427700404',
    direccion: 'Barrio Arriba, Comayagua',
  },
  {
    nombre: 'Municipalidad de Villanueva (demo)',
    tipo: 'empresa',
    documento: '05069000567895',
    telefono: '+50426700505',
    direccion: 'Centro, Villanueva, Cortés',
  },
  {
    nombre: 'María Fernanda Rivera',
    tipo: 'persona',
    documento: '0501198512345',
    telefono: '+50499000606',
    direccion: 'Colonia Jardines del Valle, San Pedro Sula',
  },
  {
    nombre: 'Juan Carlos Mejía',
    tipo: 'persona',
    documento: '0801197923456',
    telefono: '+50499000707',
    direccion: 'Colonia Kennedy, Tegucigalpa',
  },
  {
    nombre: 'Ana Lucía Paz',
    tipo: 'persona',
    documento: '0101199034567',
    telefono: '+50499000808',
    direccion: 'Barrio La Isla, La Ceiba',
  },
  {
    nombre: 'Luis Alberto Castillo',
    tipo: 'persona',
    documento: '0506198845678',
    telefono: '+50499000909',
    direccion: 'Colonia Los Álamos, Choloma',
  },
  {
    nombre: 'Rosa Elena Zelaya',
    tipo: 'persona',
    documento: '0301199256789',
    telefono: '+50499001010',
    direccion: 'Barrio San Sebastián, Comayagua',
  },
]

/** Filas nuevas de cada tabla; en una segunda ejecución todas son 0. */
export interface DemoCargada {
  personal: number
  categorias: number
  equipos: number
  clientes: number
}

/**
 * Carga los datos de demostración en una sola transacción. Se puede repetir: lo
 * que ya existe (por correo, nombre de categoría, código o serie de equipo y
 * documento de cliente) no se vuelve a insertar, y el historial solo se escribe
 * para los equipos nuevos. Las fechas del historial se calculan desde `ahora`.
 */
export async function cargarDemo(db: Db, ahora = new Date()): Promise<DemoCargada> {
  const haceDias = (dias: number) => new Date(ahora.getTime() - dias * DIA_MS)

  return db.transaction(async (tx) => {
    const personalNuevo = await tx
      .insert(personal)
      .values(ADMIN_DEMO)
      .onConflictDoNothing()
      .returning({ id: personal.id })
    const [autor] = await tx
      .select({ id: personal.id })
      .from(personal)
      .where(sql`${personal.correo} = ${ADMIN_DEMO.correo}`)
    if (!autor) throw new Error(`No existe el personal ${ADMIN_DEMO.correo}.`)

    const categoriasNuevas = await tx
      .insert(categorias)
      .values(CATEGORIAS.map((nombre) => ({ nombre })))
      .onConflictDoNothing()
      .returning({ id: categorias.id })
    // Las categorías son únicas sin distinguir mayúsculas.
    const filasCategoria = await tx
      .select({ id: categorias.id, nombre: sql<string>`lower(${categorias.nombre})` })
      .from(categorias)
      .where(
        inArray(
          sql`lower(${categorias.nombre})`,
          CATEGORIAS.map((nombre) => nombre.toLowerCase()),
        ),
      )
    const idCategoria = new Map(filasCategoria.map((fila) => [fila.nombre, fila.id]))

    const equiposNuevos = await tx
      .insert(equipos)
      .values(
        EQUIPOS.map((equipo) => {
          const categoriaId = idCategoria.get(equipo.categoria.toLowerCase())
          if (!categoriaId) throw new Error(`No existe la categoría ${equipo.categoria}.`)
          return {
            categoriaId,
            codigoInterno: equipo.codigo,
            numeroSerie: equipo.serie,
            nombre: equipo.nombre,
            tarifaDiaria: equipo.tarifa,
          }
        }),
      )
      .onConflictDoNothing()
      .returning({ id: equipos.id, codigoInterno: equipos.codigoInterno })

    if (equiposNuevos.length > 0) {
      const datos = new Map(EQUIPOS.map((equipo) => [equipo.codigo, equipo]))
      const nuevos = equiposNuevos.map(({ id, codigoInterno }) => ({
        id,
        equipo: datos.get(codigoInterno) as EquipoDemo,
      }))

      await tx.insert(estadosEquipo).values(
        nuevos.map(({ id, equipo }) => ({
          equipoId: id,
          estadoFisico: equipo.fueraDeServicio
            ? ('fuera_de_servicio' as const)
            : ('disponible' as const),
          ubicacionDeclarada: equipo.fueraDeServicio ? TALLER : equipo.ubicacion,
        })),
      )

      await tx.insert(historialEstado).values(
        nuevos.flatMap(({ id, equipo }) => [
          {
            equipoId: id,
            estadoAnterior: null,
            estadoNuevo: 'disponible' as const,
            ubicacion: equipo.ubicacion,
            nota: 'Alta del equipo.',
            personalId: autor.id,
            creadoEn: haceDias(90),
          },
          ...(equipo.fueraDeServicio
            ? [
                {
                  equipoId: id,
                  estadoAnterior: 'disponible' as const,
                  estadoNuevo: 'fuera_de_servicio' as const,
                  ubicacion: TALLER,
                  nota: equipo.fueraDeServicio,
                  personalId: autor.id,
                  creadoEn: haceDias(5),
                },
              ]
            : []),
        ]),
      )
    }

    const clientesNuevos = await tx
      .insert(clientes)
      .values(CLIENTES)
      .onConflictDoNothing()
      .returning({ id: clientes.id })

    return {
      personal: personalNuevo.length,
      categorias: categoriasNuevas.length,
      equipos: equiposNuevos.length,
      clientes: clientesNuevos.length,
    }
  })
}
