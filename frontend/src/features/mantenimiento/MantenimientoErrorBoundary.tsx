import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

/** Aviso dentro del layout cuando una orden no existe o la API no responde. */
export default function MantenimientoErrorBoundary() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404
  const title = notFound ? 'Orden no encontrada' : 'No se pudieron cargar las órdenes'

  return (
    <div className="mantenimiento">
      <title>{`${title} — Equitrak`}</title>
      <h1>{title}</h1>
      <p>
        {notFound
          ? 'La orden de mantenimiento que busca no existe.'
          : 'Revise su conexión e inténtelo de nuevo en unos momentos.'}
      </p>
      <Link className="mantenimiento-back" to="/mantenimiento">
        Volver a mantenimiento
      </Link>
    </div>
  )
}
