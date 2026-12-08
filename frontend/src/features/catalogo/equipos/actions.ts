import type { EntradaHistorial, Equipo } from '@equitrak/shared'
import { redirect, type ActionFunctionArgs } from 'react-router'
import { sendJson } from '../../clientes/api.ts'
import type { ClientActionResult } from '../../clientes/types.ts'

/** Resultado de actualizar la ubicación: el aviso, los errores por campo y, si se guardó, la fila nueva del historial. */
export interface UbicacionActionResult extends ClientActionResult {
  entradaId?: number
}

/** Da de alta el equipo con los valores ya validados del formulario y abre su detalle. */
export async function crearEquipoAction({ request }: ActionFunctionArgs) {
  const result = await sendJson<Equipo>('/api/equipos', 'POST', await request.json())
  if ('error' in result) return result.error
  return redirect(`/equipos/${result.data.id}`)
}

/** Guarda los cambios del formulario y vuelve al detalle. */
export async function editarEquipoAction({ request, params }: ActionFunctionArgs) {
  const result = await sendJson<Equipo>(`/api/equipos/${params.id}`, 'PUT', await request.json())
  if ('error' in result) return result.error
  return redirect(`/equipos/${params.id}`)
}

/**
 * Actualiza la ubicación declarada desde el detalle del equipo, sin navegar: el
 * loader del detalle se vuelve a cargar con la ubicación y el historial nuevos.
 */
export async function actualizarUbicacionAction({
  request,
  params,
}: ActionFunctionArgs): Promise<UbicacionActionResult> {
  const result = await sendJson<EntradaHistorial>(
    `/api/equipos/${params.id}/ubicacion`,
    'PUT',
    await request.json(),
  )
  if ('error' in result) return result.error
  return { type: 'success', message: 'Ubicación actualizada.', entradaId: result.data.id }
}

/** Envía la baja o la reactivación y devuelve el aviso; el detalle se vuelve a cargar con el estado nuevo. */
async function cambiarServicio(
  url: string,
  request: Request,
  message: string,
): Promise<ClientActionResult> {
  const result = await sendJson<unknown>(url, 'POST', await request.json())
  if ('error' in result) return result.error
  return { type: 'success', message }
}

/** Da de baja el equipo (solo admin) desde su detalle, sin navegar. */
export function darDeBajaAction({ request, params }: ActionFunctionArgs) {
  return cambiarServicio(`/api/equipos/${params.id}/baja`, request, 'Equipo dado de baja.')
}

/** Reactiva el equipo fuera de servicio (solo admin) desde su detalle, sin navegar. */
export function reactivarAction({ request, params }: ActionFunctionArgs) {
  return cambiarServicio(`/api/equipos/${params.id}/reactivacion`, request, 'Equipo reactivado.')
}
