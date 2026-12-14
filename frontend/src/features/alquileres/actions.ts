import type { Alquiler } from '@equitrak/shared'
import { redirect, type ActionFunctionArgs } from 'react-router'
import { sendJson } from '../clientes/api.ts'
import type { ClientActionResult } from '../clientes/types.ts'
import { avisar } from '../layout/avisos.ts'

/**
 * Crea la reserva con los valores ya validados del formulario, lo confirma con
 * un aviso y abre su detalle.
 * Si la API la rechaza, devuelve el aviso y los errores por campo, como
 * `lineas.1.equipoId` cuando ese equipo no está disponible en esas fechas.
 */
export async function crearReservaAction({ request }: ActionFunctionArgs) {
  const result = await sendJson<Alquiler>('/api/alquileres', 'POST', await request.json())
  if ('error' in result) return result.error
  const { id, cliente } = result.data
  avisar({ mensaje: `Reserva creada: alquiler n.º ${id} de ${cliente}.` })
  return redirect(`/alquileres/${id}`)
}

/**
 * Cancela la reserva desde su detalle, sin navegar, y devuelve el aviso. Después,
 * el detalle se vuelve a cargar con el alquiler cancelado o, si la API la rechazó
 * porque ya se entregó una línea, con su estado actual.
 */
export async function cancelarReservaAction({
  params,
}: ActionFunctionArgs): Promise<ClientActionResult> {
  const result = await sendJson<Alquiler>(`/api/alquileres/${params.id}/cancelacion`, 'POST', {})
  if ('error' in result) return result.error
  return { type: 'success', message: 'Reserva cancelada.' }
}
