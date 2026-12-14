import type { DetalleFactura, ValoresAnulacion } from '@equitrak/shared'
import type { ActionFunctionArgs } from 'react-router'
import { sendJson } from '../clientes/api.ts'
import type { ClientActionResult } from '../clientes/types.ts'
import { avisar } from '../layout/avisos.ts'

/**
 * Anula la factura (solo admin) desde su detalle, sin navegar: el loader del
 * detalle se vuelve a cargar con la factura anulada y un aviso del layout lo
 * confirma. Si la API la rechaza,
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
  const message = `Factura ${result.data.numero} anulada.`
  avisar({ mensaje: message })
  return { type: 'success', message }
}
