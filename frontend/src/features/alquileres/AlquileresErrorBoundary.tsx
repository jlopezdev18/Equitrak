import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

/** Aviso dentro del layout cuando un alquiler no existe o la API no responde. */
export default function AlquileresErrorBoundary() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404
  const title = notFound ? 'Alquiler no encontrado' : 'No se pudieron cargar los alquileres'

  return (
    <div className="alquileres">
      <title>{`${title} — Equitrak`}</title>
      <h1>{title}</h1>
      <p>
        {notFound
          ? 'El alquiler que busca no existe.'
          : 'Revise su conexión e inténtelo de nuevo en unos momentos.'}
      </p>
      <Link className="alquileres-back" to="/alquileres">
        Volver a alquileres
      </Link>
    </div>
  )
}
