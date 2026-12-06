import type { Equipo } from '@equitrak/shared'
import { redirect, type ActionFunctionArgs } from 'react-router'
import { sendJson } from '../../clientes/api.ts'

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
