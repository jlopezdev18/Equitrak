import { z } from 'zod'
import type { FacturaDelAlquiler } from './facturas.ts'
import { notaOpcional } from './seguimiento.ts'

// Reglas de las reservas (docs/alquileres.md). El frontend las usa con
// react-hook-form y el backend con `validar()` (ADR 0002). Las fechas son días
// completos en America/Tegucigalpa (ADR 0011), escritos como `AAAA-MM-DD`.

/** Estados de una línea de alquiler (ADR 0013), en el orden de su ciclo. */
export const estadosLinea = ['reservada', 'entregada', 'devuelta', 'cancelada'] as const

export type EstadoLinea = (typeof estadosLinea)[number]

/** Estados del alquiler, que se deducen de sus líneas (ADR 0013). */
export const estadosAlquiler = ['reservado', 'entregado', 'devuelto', 'cancelado'] as const

export type EstadoAlquiler = (typeof estadosAlquiler)[number]

/** Zona horaria de la empresa: los días de alquiler empiezan y terminan en ella. */
const ZONA_HORARIA = 'America/Tegucigalpa'

const MS_POR_DIA = 86_400_000

/** Mayor valor de una columna `integer` de PostgreSQL, como los ids. */
const ID_MAXIMO = 2_147_483_647

/** Máximo de líneas de una reserva. */
const MAXIMO_DE_LINEAS = 20

const partesDelDia = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONA_HORARIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** El día de ese instante en Tegucigalpa, como `AAAA-MM-DD`. Sin instante, el de hoy. */
export function hoyEnTegucigalpa(ahora: Date = new Date()): string {
  const partes = Object.fromEntries(
    partesDelDia.formatToParts(ahora).map(({ type, value }) => [type, value]),
  )
  return `${partes.year}-${partes.month}-${partes.day}`
}

/** Milisegundos UTC de la medianoche de un día `AAAA-MM-DD`. */
function aUtc(fecha: string): number {
  const [anio, mes, dia] = fecha.split('-').map(Number)
  return Date.UTC(anio, mes - 1, dia)
}

/** Si el texto es un día real del calendario escrito como `AAAA-MM-DD`. */
function esFecha(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false
  return new Date(aUtc(texto)).toISOString().startsWith(texto)
}

/** El día que queda `dias` días después (o antes, si es negativo): `2026-12-30` + 3 → `2027-01-02`. */
export function sumarDias(fecha: string, dias: number): string {
  return new Date(aUtc(fecha) + dias * MS_POR_DIA).toISOString().slice(0, 10)
}

/** Días completos de alquiler entre dos fechas, ambas incluidas: del 10 al 12 son 3. */
export function diasDeAlquiler(fechaInicio: string, fechaFin: string): number {
  return Math.round((aUtc(fechaFin) - aUtc(fechaInicio)) / MS_POR_DIA) + 1
}

// aCentavos y desdeCentavos se exportan para facturas.ts, no desde index.ts.

/** Importe en lempiras (`"4500.50"`) como centavos enteros, para no perder precisión. */
export function aCentavos(importe: string): bigint {
  const [enteros, decimales = ''] = importe.split('.')
  return BigInt(enteros) * 100n + BigInt(decimales.padEnd(2, '0').slice(0, 2))
}

/** Centavos enteros como importe en lempiras con 2 decimales: 1350150n → `"13501.50"`. */
export function desdeCentavos(centavos: bigint): string {
  return `${centavos / 100n}.${(centavos % 100n).toString().padStart(2, '0')}`
}

/** Tarifa diaria por días, con 2 decimales: `"4500.50"` × 3 → `"13501.50"`. */
export function importeDeLinea(tarifaDiaria: string, dias: number): string {
  return desdeCentavos(aCentavos(tarifaDiaria) * BigInt(dias))
}

/** Suma de importes en lempiras, con 2 decimales. */
export function sumarImportes(importes: readonly string[]): string {
  return desdeCentavos(importes.reduce((total, importe) => total + aCentavos(importe), 0n))
}

const mensajes = {
  clienteId: 'Por favor, elija el cliente.',
  obra: 'Por favor, ingrese la obra.',
  obraLarga: 'La obra debe tener como máximo 200 caracteres.',
  equipoId: 'Por favor, elija el equipo.',
  fechaInicio: 'Por favor, elija la fecha de inicio.',
  fechaFin: 'Por favor, elija la fecha de fin.',
  inicioPasado: 'La fecha de inicio no puede ser anterior a hoy.',
  finAnterior: 'La fecha de fin no puede ser anterior a la de inicio.',
  sinLineas: 'Agregue al menos un equipo.',
  demasiadasLineas: `Una reserva admite como máximo ${MAXIMO_DE_LINEAS} equipos.`,
  condicion: 'Por favor, indique la condición del equipo.',
}

/** Id elegido en un `<select>` (texto) o enviado por la API (número). */
function idElegido(mensaje: string) {
  return z.union([z.number(), z.string()], mensaje).transform((valor, ctx) => {
    const id = typeof valor === 'number' ? valor : Number(valor.trim() || Number.NaN)
    if (Number.isInteger(id) && id >= 1 && id <= ID_MAXIMO) return id
    ctx.addIssue({ code: 'custom', message: mensaje })
    return z.NEVER
  })
}

function fecha(mensaje: string) {
  return z.string(mensaje).refine(esFecha, mensaje)
}

const lineaSchema = z
  .object({
    equipoId: idElegido(mensajes.equipoId),
    fechaInicio: fecha(mensajes.fechaInicio),
    fechaFin: fecha(mensajes.fechaFin),
  })
  .superRefine(({ fechaInicio, fechaFin }, ctx) => {
    // Las fechas `AAAA-MM-DD` se ordenan igual como texto que como días.
    if (fechaInicio < hoyEnTegucigalpa()) {
      ctx.addIssue({ code: 'custom', path: ['fechaInicio'], message: mensajes.inicioPasado })
    }
    if (fechaFin < fechaInicio) {
      ctx.addIssue({ code: 'custom', path: ['fechaFin'], message: mensajes.finAnterior })
    }
  })

export const reservaSchema = z.object({
  clienteId: idElegido(mensajes.clienteId),
  obra: z.string(mensajes.obra).trim().min(1, mensajes.obra).max(200, mensajes.obraLarga),
  lineas: z
    .array(lineaSchema, mensajes.sinLineas)
    .min(1, mensajes.sinLineas)
    .max(MAXIMO_DE_LINEAS, mensajes.demasiadasLineas),
})

/** Valores del formulario tal como se escriben. */
export type ValoresReserva = z.input<typeof reservaSchema>

/** Datos ya normalizados que recibe POST /api/alquileres. */
export type DatosReserva = z.output<typeof reservaSchema>

/** Condición en que vuelve el equipo de una línea: decide si queda disponible o en mantenimiento. */
export const condicionesDevolucion = ['buen_estado', 'con_danos'] as const

export type CondicionDevolucion = (typeof condicionesDevolucion)[number]

/**
 * Devolución de una línea entregada: la condición del equipo y una nota opcional
 * que queda en su historial.
 */
export const devolucionSchema = z.object({
  condicion: z.enum(condicionesDevolucion, mensajes.condicion),
  nota: notaOpcional,
})

/** Valores del formulario de devolución tal como se escriben. */
export type ValoresDevolucion = z.input<typeof devolucionSchema>

/** Datos ya normalizados que recibe POST /api/alquileres/:id/lineas/:linea/devolucion. */
export type DatosDevolucion = z.output<typeof devolucionSchema>

/** Cliente activo que se puede elegir en una reserva. */
export interface ClienteReservable {
  id: number
  nombre: string
  documento: string
}

/** Equipo que no está fuera de servicio y se puede elegir en una reserva. */
export interface EquipoReservable {
  id: number
  codigoInterno: string
  nombre: string
  /** Tarifa diaria vigente, en lempiras con 2 decimales. */
  tarifaDiaria: string
}

/** Respuesta de GET /api/alquileres/opciones: lo que ofrece el formulario de reserva. */
export interface OpcionesReserva {
  clientes: ClienteReservable[]
  equipos: EquipoReservable[]
}

/** Línea de un alquiler como la devuelve la API. */
export interface LineaDeAlquiler {
  id: number
  equipoId: number
  codigoInterno: string
  /** Nombre del equipo. */
  equipo: string
  fechaInicio: string
  fechaFin: string
  /** Días completos, ambas fechas incluidas. */
  dias: number
  /** Copia de la tarifa del equipo al reservar. */
  tarifaDiaria: string
  /** Tarifa diaria por días, en lempiras. */
  importe: string
  estado: EstadoLinea
  /** Días desde la fecha de fin si la línea está vencida (entregada y sin devolver); si no, 0. */
  diasDeAtraso: number
  /** Cargo por retraso en lempiras, que se fija al devolver la línea; null mientras no se devuelve. */
  cargoPorRetraso: string | null
}

/** Alquiler con sus líneas, como lo devuelven POST /api/alquileres y GET /api/alquileres/:id. */
export interface Alquiler {
  id: number
  clienteId: number
  /** Nombre del cliente. */
  cliente: string
  obra: string
  /** Nombre del miembro del personal que lo registró. */
  registradoPor: string
  /** Fecha ISO del registro. */
  creadoEn: string
  estado: EstadoAlquiler
  /** Si alguna línea está vencida: el alquiler vencido es una condición, no un estado. */
  vencido: boolean
  lineas: LineaDeAlquiler[]
  /** Suma de los importes de las líneas, en lempiras: el total estimado. */
  total: string
  /** La factura que se emitió al devolver la última línea; null mientras no se emite. */
  factura: FacturaDelAlquiler | null
}
