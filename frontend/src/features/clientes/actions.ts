import { redirect, type ActionFunctionArgs } from 'react-router'
import { sendJson } from './api.ts'
import type { Client, ClientActionResult } from './types.ts'

/** Registra el cliente con los valores ya validados del formulario y abre su detalle. */
export async function createClientAction({ request }: ActionFunctionArgs) {
  const result = await sendJson<Client>('/api/clientes', 'POST', await request.json())
  if ('error' in result) return result.error
  return redirect(`/clientes/${result.data.id}`)
}

/** Guarda los cambios del formulario y vuelve al detalle. */
export async function updateClientAction({ request, params }: ActionFunctionArgs) {
  const result = await sendJson<Client>(`/api/clientes/${params.id}`, 'PUT', await request.json())
  if ('error' in result) return result.error
  return redirect(`/clientes/${params.id}`)
}

/**
 * Marca el cliente como inactivo o lo reactiva (ADR 0012). Después, React Router
 * vuelve a cargar el detalle con el estado nuevo.
 */
export async function clientStatusAction({
  request,
  params,
}: ActionFunctionArgs): Promise<ClientActionResult> {
  const activo = (await request.formData()).get('activo') === 'true'
  const result = await sendJson<Client>(`/api/clientes/${params.id}/activo`, 'PUT', { activo })
  if ('error' in result) return result.error
  return {
    type: 'success',
    message: activo ? 'El cliente está activo de nuevo.' : 'El cliente quedó inactivo.',
  }
}
