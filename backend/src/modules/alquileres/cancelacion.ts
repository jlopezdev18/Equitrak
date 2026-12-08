import type { Alquiler } from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import {
  bloquearAlquilerParaCancelar,
  bloquearLineasDelAlquiler,
  guardarCancelacion,
} from './repository.ts'
import { alquilerNoEncontrado, verAlquiler } from './service.ts'

function yaCancelado(): ErrorApp {
  return new ErrorApp(409, 'ALQUILER_CANCELADO', 'El alquiler ya está cancelado.')
}

function conEntregas(): ErrorApp {
  return new ErrorApp(
    409,
    'ALQUILER_CON_ENTREGAS',
    'No se puede cancelar: alguna línea del alquiler ya se entregó.',
  )
}

/**
 * Cancela una reserva (ADR 0013): el alquiler queda cancelado por ese miembro
 * del personal y todas sus líneas, canceladas, así que dejan de bloquear sus
 * fechas (ADR 0004). Solo se cancela si ninguna línea se ha entregado.
 *
 * Todo ocurre en una transacción con el alquiler y sus líneas bloqueados, y las
 * reglas se comprueban después de bloquearlos: dos cancelaciones simultáneas
 * no pasan las dos, y una entrega en curso termina antes de que se decida.
 * Un alquiler que no existe: 404; ya cancelado o con una línea entregada: 409.
 */
export async function cancelarAlquiler(
  db: Db,
  alquilerId: number,
  personalId: number,
): Promise<Alquiler> {
  await db.transaction(async (tx) => {
    const alquiler = await bloquearAlquilerParaCancelar(tx, alquilerId)
    if (!alquiler) throw alquilerNoEncontrado()
    if (alquiler.canceladoEn) throw yaCancelado()

    const lineas = await bloquearLineasDelAlquiler(tx, alquilerId)
    if (lineas.some(({ estado }) => estado !== 'reservada')) throw conEntregas()

    await guardarCancelacion(tx, { alquilerId, personalId })
  })
  return verAlquiler(db, alquilerId)
}
