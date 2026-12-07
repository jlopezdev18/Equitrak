import { z } from 'zod'
import type { EstadoFisico } from './equipos.ts'

// Reglas del seguimiento de equipos (docs/equipos.md): ubicación declarada e
// historial de estado. El frontend las usa con react-hook-form y el backend con
// `validar()` (ADR 0002).

const mensajes = {
  ubicacion: 'Por favor, ingrese la ubicación del equipo.',
  ubicacionLarga: 'La ubicación debe tener como máximo 200 caracteres.',
  notaLarga: 'La nota debe tener como máximo 500 caracteres.',
}

export const ubicacionSchema = z.object({
  ubicacion: z
    .string(mensajes.ubicacion)
    .trim()
    .min(1, mensajes.ubicacion)
    .max(200, mensajes.ubicacionLarga),
  // Opcional: vacía, null o sin enviar se guarda como null.
  nota: z
    .string()
    .trim()
    .max(500, mensajes.notaLarga)
    .nullish()
    .transform((nota) => nota || null),
})

/** Valores del formulario tal como se escriben. */
export type ValoresUbicacion = z.input<typeof ubicacionSchema>

/** Datos ya normalizados que se guardan. */
export type CambioUbicacion = z.output<typeof ubicacionSchema>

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
