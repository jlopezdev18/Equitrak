import { z } from 'zod'
import { normalizarTarifa, type EstadoFisico } from './equipos.ts'

// Reglas de las órdenes de mantenimiento (docs/mantenimiento.md). El frontend las
// usa con react-hook-form y el backend con `validar()` (ADR 0002).

/** Tipos de una orden de mantenimiento (CONTEXT.md), en el orden en que se ofrecen. */
export const tiposMantenimiento = ['correctiva', 'preventiva'] as const

export type TipoMantenimiento = (typeof tiposMantenimiento)[number]

/** Una orden está abierta hasta que se cierra con su coste final. */
export const estadosOrden = ['abierta', 'cerrada'] as const

export type EstadoOrden = (typeof estadosOrden)[number]

/** Mayor valor de una columna `integer` de PostgreSQL, como los ids. */
const ID_MAXIMO = 2_147_483_647

const mensajes = {
  equipoId: 'Por favor, elija el equipo.',
  tipo: 'Por favor, elija el tipo de mantenimiento.',
  descripcion: 'Por favor, describa el trabajo.',
  descripcionLarga: 'La descripción debe tener como máximo 500 caracteres.',
  costoVacio: 'Por favor, ingrese el coste final.',
  costo: 'Ingrese el coste en lempiras, de 0 en adelante y con hasta 2 decimales (ej. 2500.00).',
}

export const aperturaOrdenSchema = z.object({
  // El formulario lo envía como el texto del `<select>`; la API lo guarda como número.
  equipoId: z.union([z.number(), z.string()], mensajes.equipoId).transform((valor, ctx) => {
    const id = typeof valor === 'number' ? valor : Number(valor.trim() || Number.NaN)
    if (Number.isInteger(id) && id >= 1 && id <= ID_MAXIMO) return id
    ctx.addIssue({ code: 'custom', message: mensajes.equipoId })
    return z.NEVER
  }),
  // El formulario empieza sin tipo (''), para que se elija a propósito.
  tipo: z.string(mensajes.tipo).pipe(z.enum(tiposMantenimiento, mensajes.tipo)),
  descripcion: z
    .string(mensajes.descripcion)
    .trim()
    .min(1, mensajes.descripcion)
    .max(500, mensajes.descripcionLarga),
})

/** Valores del formulario tal como se escriben. */
export type ValoresApertura = z.input<typeof aperturaOrdenSchema>

/** Datos ya normalizados que recibe POST /api/ordenes-mantenimiento. */
export type DatosApertura = z.output<typeof aperturaOrdenSchema>

/** Un coste de 0 lempiras, escrito como `0`, `0.0` o `0.00`. */
const patronCero = /^0+(?:\.0{1,2})?$/

/**
 * Coste con 2 decimales, como lo guarda `numeric(12,2)`, o null si no es un
 * importe en lempiras de 0 o más. Acepta lo mismo que la tarifa diaria
 * (`normalizarTarifa`), además del 0: una garantía puede no costar nada.
 */
function normalizarCosto(valor: string): string | null {
  return patronCero.test(valor.trim()) ? '0.00' : normalizarTarifa(valor)
}

export const cierreOrdenSchema = z.object({
  costo: z.union([z.string(), z.number()], mensajes.costoVacio).transform((valor, ctx) => {
    const texto = String(valor)
    const costo = normalizarCosto(texto)
    if (costo) return costo
    ctx.addIssue({
      code: 'custom',
      message: texto.trim() === '' ? mensajes.costoVacio : mensajes.costo,
    })
    return z.NEVER
  }),
})

export type ValoresCierre = z.input<typeof cierreOrdenSchema>

/** Datos ya normalizados que recibe POST /api/ordenes-mantenimiento/:id/cierre. */
export type DatosCierre = z.output<typeof cierreOrdenSchema>

/** Reserva del equipo que la orden puede afectar: una línea reservada que aún no termina. */
export interface ReservaAfectada {
  alquilerId: number
  obra: string
  /** Días `AAAA-MM-DD` de la línea, ambos incluidos. */
  fechaInicio: string
  fechaFin: string
}

/** Orden de mantenimiento como la devuelve la API (docs/mantenimiento.md). */
export interface OrdenMantenimiento {
  id: number
  equipoId: number
  codigoInterno: string
  /** Nombre del equipo. */
  equipo: string
  tipo: TipoMantenimiento
  descripcion: string
  estado: EstadoOrden
  /** Lempiras con 2 decimales; null mientras la orden no tenga coste. */
  costo: string | null
  /** Días `AAAA-MM-DD` en Tegucigalpa. */
  fechaApertura: string
  fechaCierre: string | null
  /** Nombre de quien la abrió. */
  abiertaPor: string
  /** Nombre de quien la cerró; null mientras está abierta. */
  cerradaPor: string | null
}

/** Detalle de la orden: si está abierta, con las reservas próximas de su equipo. */
export interface DetalleOrden extends OrdenMantenimiento {
  reservasAfectadas: ReservaAfectada[]
}

/** Página de GET /api/ordenes-mantenimiento (ADR 0011). */
export interface PaginaOrdenes {
  datos: OrdenMantenimiento[]
  pagina: number
  limite: number
  total: number
}

/** Equipo que puede recibir una orden: disponible, o en mantenimiento sin orden abierta. */
export interface EquipoParaOrden {
  id: number
  codigoInterno: string
  nombre: string
  estadoFisico: Extract<EstadoFisico, 'disponible' | 'en_mantenimiento'>
}

/** Lo que ofrece el formulario para abrir una orden. */
export interface OpcionesOrden {
  equipos: EquipoParaOrden[]
}
