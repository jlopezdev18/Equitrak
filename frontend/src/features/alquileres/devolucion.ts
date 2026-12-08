import { formatearLempiras, type Alquiler, type DatosDevolucion } from '@equitrak/shared'
import type { ActionFunctionArgs } from 'react-router'
import { sendJson } from '../clientes/api.ts'
import type { ClientActionResult } from '../clientes/types.ts'

/** Resultado de registrar una devolución: el aviso y la línea a la que corresponde. */
export interface DevolucionActionResult extends ClientActionResult {
  lineaId: number
}

/**
 * Registra la devolución de una línea desde el detalle del alquiler, sin navegar:
 * el loader del detalle se vuelve a cargar con la línea devuelta. El aviso dice
 * dónde quedó el equipo, el cargo por retraso que fijó la API y, con la última
 * línea, el número de la factura que se emitió.
 */
export async function registrarDevolucionAction({
  params,
  request,
}: ActionFunctionArgs): Promise<DevolucionActionResult> {
  const lineaId = Number(params.linea)
  const datos = (await request.json()) as DatosDevolucion
  const result = await sendJson<Alquiler>(
    `/api/alquileres/${params.id}/lineas/${params.linea}/devolucion`,
    'POST',
    datos,
  )
  if ('error' in result) return { ...result.error, lineaId }

  const linea = result.data.lineas.find(({ id }) => id === lineaId)
  const equipo = linea ? `${linea.codigoInterno} · ${linea.equipo}` : 'El equipo'
  const destino = datos.condicion === 'con_danos' ? 'en mantenimiento' : 'disponible'
  const cargo = formatearLempiras(linea?.cargoPorRetraso ?? '0.00')
  // Con la última línea, la API emite la factura del alquiler y la incluye en la respuesta.
  const factura = result.data.factura ? ` Se emitió la factura ${result.data.factura.numero}.` : ''
  return {
    type: 'success',
    message: `Devolución registrada: ${equipo} quedó ${destino} en la bodega. Cargo por retraso: ${cargo}.${factura}`,
    lineaId,
  }
}
