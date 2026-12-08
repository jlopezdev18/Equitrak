import { z } from 'zod'

// Estado mostrado y disponibilidad de los equipos (docs/disponibilidad.md). Los
// calcula alquileres, que conoce las reservas (ADR 0008).

/**
 * Estados que ve el personal, en el orden en que se muestran: el estado físico, o
 * «reservado» cuando un equipo disponible tiene una reserva futura. No se guarda.
 */
export const estadosMostrados = [
  'disponible',
  'reservado',
  'alquilado',
  'en_mantenimiento',
  'fuera_de_servicio',
] as const

export type EstadoMostrado = (typeof estadosMostrados)[number]

const mensajes = {
  desde: 'Indique la fecha de inicio como AAAA-MM-DD.',
  hasta: 'Indique la fecha de fin como AAAA-MM-DD.',
  hastaAnterior: 'La fecha de fin no puede ser anterior a la de inicio.',
}

/**
 * Días completos en Tegucigalpa, ambos incluidos, escritos como `AAAA-MM-DD`:
 * la consulta de GET /api/equipos/disponibles.
 */
export const rangoDeFechasSchema = z
  .object({
    desde: z.iso.date(mensajes.desde),
    hasta: z.iso.date(mensajes.hasta),
  })
  // Las fechas `AAAA-MM-DD` se ordenan igual como texto que como días.
  .refine(({ desde, hasta }) => hasta >= desde, {
    path: ['hasta'],
    message: mensajes.hastaAnterior,
  })

export type RangoDeFechas = z.output<typeof rangoDeFechasSchema>
