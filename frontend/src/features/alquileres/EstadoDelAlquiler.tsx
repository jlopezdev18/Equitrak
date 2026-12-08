import type { EstadoAlquiler } from '@equitrak/shared'
import { estadoAlquilerLabels } from './formato.ts'

interface EstadoDelAlquilerProps {
  estado: EstadoAlquiler
  /** Vencido es una condición, no un estado: se marca junto al estado (CONTEXT.md). */
  vencido: boolean
}

/** Estado deducido del alquiler y, si está vencido, la marca «Vencido» con texto. */
export default function EstadoDelAlquiler({ estado, vencido }: EstadoDelAlquilerProps) {
  return (
    <span className="alquileres-estado">
      <span className="alquileres-badge" data-estado={estado}>
        {estadoAlquilerLabels[estado]}
      </span>
      {vencido ? <span className="alquileres-badge alquileres-vencido">Vencido</span> : null}
    </span>
  )
}
