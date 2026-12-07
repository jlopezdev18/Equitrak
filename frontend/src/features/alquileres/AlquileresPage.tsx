import { Link } from 'react-router'

/** Entrada de la sección: por ahora lleva a la reserva; la lista llegará con su card (JOS-49). */
export default function AlquileresPage() {
  return (
    <div className="alquileres">
      <title>Alquileres — Equitrak</title>
      <h1>Alquileres</h1>
      <p>Reserve uno o más equipos para un cliente. La lista de alquileres llegará próximamente.</p>
      <div className="alquileres-actions">
        <Link className="alquileres-button" to="/alquileres/nuevo">
          Nueva reserva
        </Link>
      </div>
    </div>
  )
}
