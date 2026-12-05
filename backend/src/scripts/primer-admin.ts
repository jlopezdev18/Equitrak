// Crea el primer admin con los datos de las variables ADMIN_* (ADR 0006). Lo
// ejecuta `npm run seed:admin` (sembrar-admin.ts) y se puede repetir sin duplicarlo.
import { z } from 'zod'
import { crearAdmin, type DatosAdmin } from '../modules/auth/index.ts'
import type { Config } from '../shared/config.ts'
import { crearDb } from '../shared/db.ts'

// Las variables se leen como texto; los mensajes nunca incluyen su valor.
const variable = z.string({ error: 'falta la variable.' })

const variablesAdminSchema = z.object({
  ADMIN_NOMBRE: variable.trim().min(1, 'no puede estar vacía.'),
  ADMIN_CORREO: variable.trim().pipe(z.email('debe ser un correo electrónico válido.')),
  ADMIN_TELEFONO: variable.trim().min(7, 'debe tener al menos 7 caracteres.'),
  // La contraseña se cifra tal como se escribió, igual que en el registro.
  ADMIN_CONTRASENA: variable.min(8, 'debe tener al menos 8 caracteres.'),
})

/** Valida las variables ADMIN_*. Lanza un error que nombra cada una que falta o no es válida. */
export function leerAdmin(env: NodeJS.ProcessEnv): DatosAdmin {
  const resultado = variablesAdminSchema.safeParse(env)

  if (!resultado.success) {
    const detalle = resultado.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join(' ')
    throw new Error(
      `Variables del admin inválidas. ${detalle} Defínalas en el entorno o en backend/.env.`,
    )
  }

  const { ADMIN_NOMBRE, ADMIN_CORREO, ADMIN_TELEFONO, ADMIN_CONTRASENA } = resultado.data
  return {
    nombreCompleto: ADMIN_NOMBRE,
    correo: ADMIN_CORREO,
    telefono: ADMIN_TELEFONO,
    contrasena: ADMIN_CONTRASENA,
  }
}

/**
 * Tarea de `npm run seed:admin`: crea el admin aprobado en la base de DATABASE_URL.
 * Si su correo ya es de un admin aprobado no cambia nada, ni siquiera la contraseña;
 * si es de otra cuenta, falla sin modificarla.
 */
export async function sembrarAdmin({ DATABASE_URL }: Config, env: NodeJS.ProcessEnv) {
  const datos = leerAdmin(env)
  const db = crearDb(DATABASE_URL)
  try {
    const { cuenta, creada } = await crearAdmin(db, datos)

    if (creada) {
      console.log(`Admin creado: ${cuenta.correo}.`)
    } else if (cuenta.rol === 'admin' && cuenta.estadoCuenta === 'aprobada') {
      console.log(`El admin ${cuenta.correo} ya existe; no se modificó.`)
    } else {
      throw new Error(
        `Ya existe la cuenta ${cuenta.correo}, pero no es un admin aprobado. ` +
          'El script no la modifica; use otro correo en ADMIN_CORREO.',
      )
    }
  } finally {
    await db.$client.end()
  }
}
