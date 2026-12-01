import { z } from 'zod'

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: 'Debe ser una URL de PostgreSQL (postgres://usuario:clave@host:puerto/base).',
  }),
})

export type Config = z.infer<typeof configSchema>

/**
 * Valida las variables de entorno al arrancar (ADR 0011).
 * Lanza un error que nombra cada variable inválida o ausente.
 */
export function cargarConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const resultado = configSchema.safeParse(env)

  if (!resultado.success) {
    const detalle = resultado.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Configuración inválida. ${detalle}`)
  }

  return resultado.data
}
