import { formatearLempiras } from '@equitrak/shared'
import { Link, useLoaderData, useSearchParams } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'
import { useCurrentAccount } from '../auth/session.ts'
import { contarFacturas, estadoDeLaFactura } from './formato.ts'
import type { facturasLoader } from './loaders.ts'

const caption = 'Facturas emitidas'

/** Facturas emitidas, de la más reciente a la más antigua, con la página en la URL. */
export default function FacturasPage() {
  const { datos, pagina, limite, total } = useLoaderData<typeof facturasLoader>()
  const { rol } = useCurrentAccount()
  const [searchParams] = useSearchParams()
  const totalPages = Math.max(1, Math.ceil(total / limite))

  /** Enlace a otra página de la lista. */
  function pageLink(page: number) {
    const params = new URLSearchParams(searchParams)
    if (page === 1) params.delete('pagina')
    else params.set('pagina', String(page))
    return { search: params.size > 0 ? `?${params}` : '' }
  }

  return (
    <div className="facturas">
      <title>Facturas — Equitrak</title>
      <div className="facturas-header">
        <h1>Facturas</h1>
        {rol === 'admin' ? (
          <Link className="facturas-link" to="/facturas/tasa-isv">
            Tasa de ISV
          </Link>
        ) : null}
      </div>
      <p role="status">
        {total === 0
          ? 'Aún no hay facturas. Se emiten al registrar la devolución de la última línea de un alquiler.'
          : contarFacturas(total)}
      </p>
      {datos.length > 0 ? (
        <div className="facturas-table" role="region" aria-label={caption} tabIndex={0}>
          <table>
            <caption className="facturas-visually-hidden">{caption}</caption>
            <thead>
              <tr>
                <th scope="col">Número</th>
                <th scope="col">Emisión</th>
                <th scope="col">Cliente</th>
                <th scope="col">Alquiler</th>
                <th scope="col" className="facturas-number">
                  Total
                </th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {datos.map((factura) => (
                <tr key={factura.id}>
                  <td className="facturas-nowrap">
                    <Link to={`/facturas/${factura.id}`}>{factura.numero}</Link>
                  </td>
                  <td className="facturas-nowrap">{formatearDia(factura.fechaEmision)}</td>
                  <td>{factura.cliente}</td>
                  <td className="facturas-nowrap">
                    <Link
                      to={`/alquileres/${factura.alquilerId}`}
                    >{`n.º ${factura.alquilerId}`}</Link>
                  </td>
                  <td className="facturas-number">{formatearLempiras(factura.total)}</td>
                  <td>
                    <span
                      className="facturas-badge"
                      data-estado={factura.anulada ? 'anulada' : 'vigente'}
                    >
                      {estadoDeLaFactura(factura)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {totalPages > 1 ? (
        <nav className="facturas-pagination" aria-label="Paginación">
          {pagina > 1 ? (
            <Link to={pageLink(pagina - 1)} rel="prev">
              Anterior
            </Link>
          ) : null}
          <span>{`Página ${pagina} de ${totalPages}`}</span>
          {pagina < totalPages ? (
            <Link to={pageLink(pagina + 1)} rel="next">
              Siguiente
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  )
}
