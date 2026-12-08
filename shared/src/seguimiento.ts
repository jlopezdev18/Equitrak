import { z } from 'zod'
import type { EstadoFisico } from './equipos.ts'

// Reglas del seguimiento de equipos (docs/equipos.md): ubicación declarada,
// baja y reactivación, e historial de estado. El frontend las usa con react-hook-form y el backend con
// `validar()` (ADR 0002).

const mensajes = {
  ubicacion: 'Por favor, ingrese la ubicación del equipo.',
  ubicacionLarga: 'La ubicación debe tener como máximo 200 caracteres.',
  notaLarga: 'La nota debe tener como máximo 500 caracteres.',
  motivo: 'Por favor, indique el motivo de la baja.',
  motivoLargo: 'El motivo debe tener como máximo 500 caracteres.',
}

/**
 * Nota opcional de un cambio: vacía, null o sin enviar se guarda como null. La
 * comparte la devolución de una línea, cuya nota queda en el historial del equipo.
 */
export const notaOpcional = z
  .string()
  .trim()
  .max(500, mensajes.notaLarga)
  .nullish()
  .transform((nota) => nota || null)

export const ubicacionSchema = z.object({
  ubicacion: z
    .string(mensajes.ubicacion)
    .trim()
    .min(1, mensajes.ubicacion)
    .max(200, mensajes.ubicacionLarga),
  nota: notaOpcional,
})

/** Valores del formulario tal como se escriben. */
export type ValoresUbicacion = z.input<typeof ubicacionSchema>

/** Datos ya normalizados que se guardan. */
export type CambioUbicacion = z.output<typeof ubicacionSchema>

/** Baja de un equipo (solo admin): el motivo es obligatorio y queda como nota en el historial. */
export const bajaSchema = z.object({
  motivo: z.string(mensajes.motivo).trim().min(1, mensajes.motivo).max(500, mensajes.motivoLargo),
})

export type ValoresBaja = z.input<typeof bajaSchema>
export type DatosBaja = z.output<typeof bajaSchema>

/** Reactivación de un equipo fuera de servicio (solo admin), con una nota opcional. */
export const reactivacionSchema = z.object({ nota: notaOpcional })

export type ValoresReactivacion = z.input<typeof reactivacionSchema>
export type DatosReactivacion = z.output<typeof reactivacionSchema>

/** Fila del historial de estado de un equipo, como la devuelve la API. */
export interface EntradaHistorial {
  id: number
  /** Null solo en el alta del equipo. */
  estadoAnterior: EstadoFisico | null
  estadoNuevo: EstadoFisico
  ubicacion: string
  nota: string | null
  /** Nombre completo del miembro del personal responsable. */
  personal: string
  /** Fecha ISO del cambio. */
  creadoEn: string
}

/** Página de GET /api/equipos/:id/historial (ADR 0011), del más reciente al más antiguo. */
export interface PaginaHistorial {
  datos: EntradaHistorial[]
  pagina: number
  limite: number
  total: number
}
