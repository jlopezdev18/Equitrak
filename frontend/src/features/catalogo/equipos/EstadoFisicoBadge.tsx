import type { EstadoFisico } from '@equitrak/shared'
import { estadoFisicoLabels } from './formato.ts'

/** Estado físico del equipo con texto, no solo con color. */
export default function EstadoFisicoBadge({ estado }: { estado: EstadoFisico }) {
  return (
    <span className="equipos-badge" data-estado={estado}>
      {estadoFisicoLabels[estado]}
    </span>
  )
}
