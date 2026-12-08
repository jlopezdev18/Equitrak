import type { DetalleFactura, ValoresAnulacion } from '@equitrak/shared'
import type { ActionFunctionArgs } from 'react-router'
import { sendJson } from '../clientes/api.ts'
import type { ClientActionResult } from '../clientes/types.ts'

/**
 * Anula la factura (solo admin) desde su detalle, sin navegar: el loader del
 * detalle se vuelve a cargar con la factura anulada. Si la API la rechaza,
 * devuelve el aviso y el error del motivo.
 */
export async function anularFacturaAction({
  request,
  params,
}: ActionFunctionArgs): Promise<ClientActionResult> {
  const valores = (await request.json()) as ValoresAnulacion
  const result = await sendJson<DetalleFactura>(
    `/api/facturas/${params.id}/anulacion`,
    'POST',
    valores,
  )
  if ('error' in result) return result.error
  return { type: 'success', message: `Factura ${result.data.numero} anulada.` }
}
