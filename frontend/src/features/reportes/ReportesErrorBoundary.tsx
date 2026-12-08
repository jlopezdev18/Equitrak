import { Link } from 'react-router'

/** Aviso dentro del layout cuando la API no devuelve el reporte. */
export default function ReportesErrorBoundary() {
  return (
    <div className="reportes">
      <title>No se pudo cargar el reporte — Equitrak</title>
      <h1>No se pudo cargar el reporte</h1>
      <p>Revise su conexión e inténtelo de nuevo en unos momentos.</p>
      <Link className="reportes-button" to="/reportes/utilizacion">
        Volver a intentarlo
      </Link>
    </div>
  )
}
