import type { Alquiler } from '@equitrak/shared'
import { redirect, type ActionFunctionArgs } from 'react-router'
import { sendJson } from '../clientes/api.ts'

/**
 * Crea la reserva con los valores ya validados del formulario y abre su detalle.
 * Si la API la rechaza, devuelve el aviso y los errores por campo, como
 * `lineas.1.equipoId` cuando ese equipo no está disponible en esas fechas.
 */
export async function crearReservaAction({ request }: ActionFunctionArgs) {
  const result = await sendJson<Alquiler>('/api/alquileres', 'POST', await request.json())
  if ('error' in result) return result.error
  return redirect(`/alquileres/${result.data.id}`)
}
