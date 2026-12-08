import { z } from 'zod'

const baseSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: 'Debe ser una URL de PostgreSQL (postgres://usuario:clave@host:puerto/base).',
  }),
})

const OBLIGATORIA_CON_TWILIO = 'Es obligatoria cuando SMS_PROVEEDOR es twilio.'

/**
 * Proveedor de SMS (ADR 0009): Twilio en producción, consola en desarrollo y
 * pruebas. Las claves de Twilio solo se exigen si se usa Twilio.
 */
const smsSchema = z.discriminatedUnion(
  'SMS_PROVEEDOR',
  [
    z.object({ SMS_PROVEEDOR: z.literal('consola') }),
    z.object({
      SMS_PROVEEDOR: z.literal('twilio'),
      TWILIO_ACCOUNT_SID: z
        .string({ error: OBLIGATORIA_CON_TWILIO })
        .regex(/^AC[0-9a-f]{32}$/i, { error: 'Debe ser el Account SID de Twilio (AC…).' }),
      TWILIO_AUTH_TOKEN: z.string({ error: OBLIGATORIA_CON_TWILIO }).min(1, {
        error: OBLIGATORIA_CON_TWILIO,
      }),
      TWILIO_FROM: z.string({ error: OBLIGATORIA_CON_TWILIO }).regex(/^\+[1-9]\d{7,14}$/, {
        error: 'Debe ser un número en formato E.164: + y el código de país.',
      }),
    }),
  ],
  { error: 'Debe ser twilio o consola.' },
)

const configSchema = baseSchema.and(smsSchema).superRefine((config, ctx) => {
  if (config.NODE_ENV === 'production' && config.SMS_PROVEEDOR !== 'twilio') {
    ctx.addIssue({
      code: 'custom',
      path: ['SMS_PROVEEDOR'],
      message: 'En producción debe ser twilio.',
    })
  }
})

export type Config = z.infer<typeof configSchema>

/**
 * Valida las variables de entorno al arrancar (ADR 0011).
 * Lanza un error que nombra cada variable inválida o ausente.
 */
export function cargarConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const resultado = configSchema.safeParse({
    ...env,
    SMS_PROVEEDOR: env.SMS_PROVEEDOR ?? (env.NODE_ENV === 'production' ? 'twilio' : 'consola'),
  })

  if (!resultado.success) {
    const detalle = resultado.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Configuración inválida. ${detalle}`)
  }

  return resultado.data
}
