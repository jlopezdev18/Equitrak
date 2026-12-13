import type { EstadoAlquiler } from '@equitrak/shared'
import Badge, { type BadgeTone } from '../../components/ui/Badge.tsx'
import { estadoAlquilerLabels } from './formato.ts'

const tonos: Record<EstadoAlquiler, BadgeTone> = {
  reservado: 'info',
  entregado: 'warning',
  devuelto: 'success',
  cancelado: 'neutral',
}

interface EstadoDelAlquilerProps {
  estado: EstadoAlquiler
  /** Vencido es una condición, no un estado: se marca junto al estado (CONTEXT.md). */
  vencido: boolean
}

/** Estado deducido del alquiler y, si está vencido, la marca «Vencido» con texto. */
export default function EstadoDelAlquiler({ estado, vencido }: EstadoDelAlquilerProps) {
  return (
    <span className="alquileres-estado">
      <Badge tone={tonos[estado]}>{estadoAlquilerLabels[estado]}</Badge>
      {vencido ? <Badge tone="danger">Vencido</Badge> : null}
    </span>
  )
}
