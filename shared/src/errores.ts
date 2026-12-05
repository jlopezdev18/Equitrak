import { z } from 'zod'

/**
 * Formato común de los errores de la API (ADR 0011).
 * `campos` solo aparece en los errores que se deben a un campo concreto.
 */
export const errorApiSchema = z.object({
  error: z.object({
    codigo: z.string(),
    mensaje: z.string(),
    campos: z.record(z.string(), z.string()).optional(),
  }),
})

export type ErrorApi = z.infer<typeof errorApiSchema>
