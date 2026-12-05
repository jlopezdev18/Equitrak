// Arranque común del servidor y de los scripts de línea de comandos. El archivo
// de entrada solo hace `process.exit(await ejecutarTarea(tarea, { fallo }))`.
import { cargarConfig, type Config } from './config.ts'
import { describirCausas } from './errors.ts'

/** Trabajo de un punto de entrada: recibe la configuración validada y el entorno. */
export type Tarea = (config: Config, env: NodeJS.ProcessEnv) => Promise<void>

interface OpcionesTarea {
  /** Inicio del mensaje de error, como «No se pudieron aplicar las migraciones». */
  fallo: string
  env?: NodeJS.ProcessEnv
}

/**
 * Valida la configuración, ejecuta la tarea y devuelve el código de salida: 0 si
 * termina bien y 1 si algo falla. El error se muestra en una línea con su cadena
 * de causas, sin la pila ni los valores de las variables de entorno.
 */
export async function ejecutarTarea(
  tarea: Tarea,
  { fallo, env = process.env }: OpcionesTarea,
): Promise<number> {
  try {
    await tarea(cargarConfig(env), env)
    return 0
  } catch (error) {
    console.error(`${fallo}: ${describirCausas(error)}`)
    return 1
  }
}
