import type { DetalleOrden } from '@equitrak/shared'
import { redirect, type ActionFunctionArgs } from 'react-router'
import { sendJson } from '../clientes/api.ts'
import type { ClientActionResult } from '../clientes/types.ts'

/**
 * Abre la orden con los valores ya validados del formulario y muestra su
 * detalle, que avisa de las reservas próximas del equipo. Si la API la rechaza,
 * devuelve el aviso y los errores por campo.
 */
export async function abrirOrdenAction({ request }: ActionFunctionArgs) {
  const result = await sendJson<DetalleOrden>(
    '/api/ordenes-mantenimiento',
    'POST',
    await request.json(),
  )
  if ('error' in result) return result.error
  return redirect(`/mantenimiento/${result.data.id}`)
}

/**
 * Cierra la orden desde su detalle, sin navegar, y devuelve el aviso. Después,
 * el detalle se vuelve a cargar con la orden cerrada y su coste final.
 */
export async function cerrarOrdenAction({
  request,
  params,
}: ActionFunctionArgs): Promise<ClientActionResult> {
  const result = await sendJson<DetalleOrden>(
    `/api/ordenes-mantenimiento/${params.id}/cierre`,
    'POST',
    await request.json(),
  )
  if ('error' in result) return result.error
  return { type: 'success', message: 'Orden cerrada: el equipo vuelve a estar disponible.' }
}
