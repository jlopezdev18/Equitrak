import type { EstadoMostrado } from '@equitrak/shared'
import { estadoLabels } from './formato.ts'

/**
 * Estado del equipo con texto, no solo con color. Recibe el estado mostrado en la
 * lista y el detalle, y el estado físico en el historial: todo estado físico es
 * también un estado mostrado.
 */
export default function EstadoBadge({ estado }: { estado: EstadoMostrado }) {
  return (
    <span className="equipos-badge" data-estado={estado}>
      {estadoLabels[estado]}
    </span>
  )
}
