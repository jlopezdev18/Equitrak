import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

/** Aviso dentro del layout cuando una factura no existe o la API no responde. */
export default function FacturacionErrorBoundary() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404
  const title = notFound ? 'Factura no encontrada' : 'No se pudieron cargar las facturas'

  return (
    <div className="facturas">
      <title>{`${title} — Equitrak`}</title>
      <h1>{title}</h1>
      <p>
        {notFound
          ? 'La factura que busca no existe.'
          : 'Revise su conexión e inténtelo de nuevo en unos momentos.'}
      </p>
      <Link className="facturas-back" to="/facturas">
        Volver a facturas
      </Link>
    </div>
  )
}
