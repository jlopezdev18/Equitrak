import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

/** Aviso dentro del layout cuando un equipo no existe o la API no responde. */
export default function EquiposErrorBoundary() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404
  const title = notFound ? 'Equipo no encontrado' : 'No se pudieron cargar los equipos'

  return (
    <div className="equipos">
      <title>{`${title} — Equitrak`}</title>
      <h1>{title}</h1>
      <p>
        {notFound
          ? 'El equipo que busca no existe.'
          : 'Revise su conexión e inténtelo de nuevo en unos momentos.'}
      </p>
      <Link className="equipos-back" to="/equipos">
        Volver a equipos
      </Link>
    </div>
  )
}
