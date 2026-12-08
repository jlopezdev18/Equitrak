import type { ReservaAfectada } from '@equitrak/shared'
import { useId } from 'react'
import { Link } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'

/**
 * Aviso de las reservas próximas del equipo de una orden abierta (ADR 0008): la
 * orden se puede abrir igual, pero el personal debe saber qué alquileres afecta.
 * Cada uno enlaza a su detalle, con su obra y sus fechas.
 */
export default function ReservasAfectadas({ reservas }: { reservas: ReservaAfectada[] }) {
  const headingId = useId()

  return (
    <section className="mantenimiento-aviso" aria-labelledby={headingId}>
      <h2 id={headingId}>Reservas próximas afectadas</h2>
      <p>
        El equipo tiene reservas que este mantenimiento puede afectar. Ciérrelo antes de que
        empiecen o avise al cliente.
      </p>
      <ul>
        {reservas.map(({ alquilerId, obra, fechaInicio, fechaFin }) => (
          <li key={`${alquilerId}-${fechaInicio}`}>
            <Link to={`/alquileres/${alquilerId}`}>{`Alquiler n.º ${alquilerId}`}</Link>
            {` · ${obra} · ${formatearDia(fechaInicio)} – ${formatearDia(fechaFin)}`}
          </li>
        ))}
      </ul>
    </section>
  )
}
