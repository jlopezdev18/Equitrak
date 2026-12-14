import type { Alquiler } from '@equitrak/shared'
import type { ActionFunctionArgs } from 'react-router'
import { sendJson } from '../clientes/api.ts'
import type { ClientActionResult } from '../clientes/types.ts'
import { avisar } from '../layout/avisos.ts'

/** Resultado de registrar una entrega: el aviso y la línea a la que corresponde. */
export interface EntregaActionResult extends ClientActionResult {
  lineaId: number
}

/**
 * Registra la entrega de una línea desde el detalle del alquiler, sin navegar: el
 * loader del detalle se vuelve a cargar con la línea entregada y un aviso del
 * layout lo confirma.
 */
export async function registrarEntregaAction({
  params,
}: ActionFunctionArgs): Promise<EntregaActionResult> {
  const lineaId = Number(params.linea)
  const result = await sendJson<Alquiler>(
    `/api/alquileres/${params.id}/lineas/${params.linea}/entrega`,
    'POST',
    {},
  )
  if ('error' in result) return { ...result.error, lineaId }

  const linea = result.data.lineas.find(({ id }) => id === lineaId)
  const equipo = linea ? `${linea.codigoInterno} · ${linea.equipo}` : 'El equipo'
  const message = `Entrega registrada: ${equipo} está alquilado en la obra.`
  avisar({ mensaje: message })
  return { type: 'success', message, lineaId }
}
