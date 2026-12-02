import type { Db } from '../../shared/db.ts'
import { comprobarConexion } from './repository.ts'

export interface EstadoSalud {
  estado: 'ok'
}

/** Responde «ok» solo si la base de datos contesta. */
export async function obtenerSalud(db: Db): Promise<EstadoSalud> {
  await comprobarConexion(db)
  return { estado: 'ok' }
}
