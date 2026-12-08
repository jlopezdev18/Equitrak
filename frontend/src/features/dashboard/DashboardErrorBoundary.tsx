import { Link } from 'react-router'

/** Aviso dentro del layout cuando la API no responde al cargar el dashboard. */
export default function DashboardErrorBoundary() {
  return (
    <div className="dashboard">
      <title>No se pudo cargar el dashboard — Equitrak</title>
      <h1>No se pudo cargar el dashboard</h1>
      <p>Revise su conexión e inténtelo de nuevo en unos momentos.</p>
      <Link className="dashboard-link" to="/dashboard">
        Reintentar
      </Link>
    </div>
  )
}
