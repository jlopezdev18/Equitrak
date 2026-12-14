import {
  formatearLempiras,
  type DatosPago,
  type DetalleFactura,
  type MetodoPago,
} from '@equitrak/shared'
import type { ActionFunctionArgs } from 'react-router'
import { sendJson } from '../clientes/api.ts'
import type { ClientActionResult } from '../clientes/types.ts'
import { avisar } from '../layout/avisos.ts'

/** Método de pago como se muestra en el formulario y en la tabla de pagos. */
export const etiquetasDelMetodo: Record<MetodoPago, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
}

/** Método de pago como se escribe en una frase: «en efectivo», «por transferencia». */
const metodoEnFrase: Record<MetodoPago, string> = {
  efectivo: 'en efectivo',
  transferencia: 'por transferencia',
}

/**
 * Registra un pago desde el detalle de la factura, sin navegar: el loader del
 * detalle se vuelve a cargar con el pago y el saldo nuevo. El aviso del layout
 * dice el monto, el método y el saldo que queda, o que la factura quedó pagada. Si la
 * API lo rechaza, devuelve el aviso y el error del campo, como un monto mayor
 * que el saldo.
 */
export async function registrarPagoAction({
  params,
  request,
}: ActionFunctionArgs): Promise<ClientActionResult> {
  const datos = (await request.json()) as DatosPago
  const result = await sendJson<DetalleFactura>(`/api/facturas/${params.id}/pagos`, 'POST', datos)
  if ('error' in result) return result.error

  const { saldo, pagada } = result.data
  const restante = pagada
    ? 'La factura quedó pagada.'
    : `Saldo pendiente: ${formatearLempiras(saldo)}.`
  const message = `Pago registrado: ${formatearLempiras(datos.monto)} ${metodoEnFrase[datos.metodo]}. ${restante}`
  avisar({ mensaje: message })
  return { type: 'success', message }
}
