import { Link, useLocation } from 'react-router'

/** Aviso bajo las pestañas cuando la API no devuelve el reporte; reintenta la misma consulta. */
export default function ReportesErrorBoundary() {
  const { pathname, search } = useLocation()

  return (
    <>
      <title>No se pudo cargar el reporte — Equitrak</title>
      <h1>No se pudo cargar el reporte</h1>
      <p>Revise su conexión e inténtelo de nuevo en unos momentos.</p>
      <Link className="reportes-button" to={`${pathname}${search}`}>
        Volver a intentarlo
      </Link>
    </>
  )
}
