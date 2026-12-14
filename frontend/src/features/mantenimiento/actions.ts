import type { DetalleOrden } from '@equitrak/shared'
import { redirect, type ActionFunctionArgs } from 'react-router'
import { sendJson } from '../clientes/api.ts'
import type { ClientActionResult } from '../clientes/types.ts'
import { avisar } from '../layout/avisos.ts'
import { equipoDeLaOrden } from './formato.ts'

/**
 * Abre la orden con los valores ya validados del formulario, lo confirma con un
 * aviso y muestra su detalle, que avisa de las reservas próximas del equipo. Si la API la rechaza,
 * devuelve el aviso y los errores por campo.
 */
export async function abrirOrdenAction({ request }: ActionFunctionArgs) {
  const result = await sendJson<DetalleOrden>(
    '/api/ordenes-mantenimiento',
    'POST',
    await request.json(),
  )
  if ('error' in result) return result.error
  const orden = result.data
  avisar({
    mensaje: `Orden n.º ${orden.id} abierta: ${equipoDeLaOrden(orden)} queda en mantenimiento hasta cerrarla.`,
  })
  return redirect(`/mantenimiento/${orden.id}`)
}

/**
 * Cierra la orden desde su detalle, sin navegar, y lo confirma con un aviso que
 * enlaza el equipo. Después, el detalle se vuelve a cargar con la orden cerrada
 * y su coste final.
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
  const orden = result.data
  const message = 'Orden cerrada: el equipo vuelve a estar disponible.'
  avisar({
    mensaje: message,
    enlace: {
      to: `/equipos/${orden.equipoId}`,
      descripcion: `el equipo ${equipoDeLaOrden(orden)}`,
    },
  })
  return { type: 'success', message }
}
