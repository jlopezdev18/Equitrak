import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

/** Aviso dentro del layout cuando un cliente no existe o la API no responde. */
export default function ClientsErrorBoundary() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404
  const title = notFound ? 'Cliente no encontrado' : 'No se pudieron cargar los clientes'

  return (
    <div className="clientes">
      <title>{`${title} — Equitrak`}</title>
      <h1>{title}</h1>
      <p>
        {notFound
          ? 'El cliente que busca no existe.'
          : 'Revise su conexión e inténtelo de nuevo en unos momentos.'}
      </p>
      <Link className="clientes-back" to="/clientes">
        Volver a clientes
      </Link>
    </div>
  )
}
