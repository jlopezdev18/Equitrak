import { eq } from 'drizzle-orm'
import type { Db } from '../../shared/db.ts'
import type { TipoMensaje } from './mensaje.ts'
import { notificacionesEnviadas } from './schema.ts'

/**
 * Registra el mensaje de ese tipo para la línea y devuelve el id del registro, o
 * null si ya estaba registrado: la clave única (línea, tipo) decide, también entre
 * dos ejecuciones simultáneas, quién envía el mensaje (ADR 0017).
 */
export async function registrarNotificacion(
  db: Db,
  notificacion: { lineaAlquilerId: number; tipo: TipoMensaje },
): Promise<number | null> {
  const [registro] = await db
    .insert(notificacionesEnviadas)
    .values(notificacion)
    .onConflictDoNothing()
    .returning({ id: notificacionesEnviadas.id })
  return registro?.id ?? null
}

/** Borra el registro de un mensaje que no se envió, para reintentarlo en la siguiente ejecución. */
export async function borrarNotificacion(db: Db, id: number): Promise<void> {
  await db.delete(notificacionesEnviadas).where(eq(notificacionesEnviadas.id, id))
}
