import type { EstadoMostrado } from '@equitrak/shared'
import Badge, { type BadgeTone } from '../../../components/ui/Badge.tsx'
import { estadoLabels } from './formato.ts'

const tonos: Record<EstadoMostrado, BadgeTone> = {
  disponible: 'success',
  reservado: 'reserved',
  alquilado: 'info',
  en_mantenimiento: 'warning',
  fuera_de_servicio: 'neutral',
}

/**
 * Estado del equipo con texto, no solo con color. Recibe el estado mostrado en la
 * lista y el detalle, y el estado físico en el historial: todo estado físico es
 * también un estado mostrado.
 */
export default function EstadoBadge({ estado }: { estado: EstadoMostrado }) {
  return <Badge tone={tonos[estado]}>{estadoLabels[estado]}</Badge>
}
