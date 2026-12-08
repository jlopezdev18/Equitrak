import { porcentajeDeTasa, type TasaIsvVigente, type ValoresTasaIsv } from '@equitrak/shared'
import type { ActionFunctionArgs } from 'react-router'
import { sendJson } from '../clientes/api.ts'
import type { ClientActionResult } from '../clientes/types.ts'

/**
 * Fija la nueva tasa de ISV sin navegar. Después, la vista se vuelve a cargar
 * con la tasa vigente. Si la API la rechaza, devuelve el aviso y el error del campo.
 */
export async function fijarTasaIsvAction({
  request,
}: ActionFunctionArgs): Promise<ClientActionResult> {
  const valores = (await request.json()) as ValoresTasaIsv
  const result = await sendJson<TasaIsvVigente>('/api/tasas-isv', 'POST', valores)
  if ('error' in result) return result.error
  const porcentaje = porcentajeDeTasa(result.data.tasa)
  return {
    type: 'success',
    message: `Tasa de ISV actualizada: las facturas nuevas se emitirán con el ${porcentaje} %. Las ya emitidas no cambian.`,
  }
}
