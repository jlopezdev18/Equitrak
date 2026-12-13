import { formatearLempiras } from '@equitrak/shared'
import { Link, useLoaderData, useSearchParams } from 'react-router'
import EstadoDelAlquiler from './EstadoDelAlquiler.tsx'
import FiltrosAlquileres from './FiltrosAlquileres.tsx'
import { formatearDia } from './formato.ts'
import type { alquileresLoader } from './loaders.ts'
import ButtonLink from '../../components/ui/ButtonLink.tsx'

function countLabel(total: number): string {
  return total === 1 ? '1 alquiler' : `${total} alquileres`
}

/** Parámetros de la URL que filtran la lista. */
const filterParams = ['estado', 'cliente', 'vencidos', 'desde', 'hasta']

/** Lista de alquileres con su estado deducido, la marca de vencido y sus filtros. */
export default function AlquileresPage() {
  const { alquileres, clientes } = useLoaderData<typeof alquileresLoader>()
  const { datos, pagina, limite, total } = alquileres
  const [searchParams] = useSearchParams()
  const filtered = filterParams.some((name) => searchParams.has(name))
  const totalPages = Math.max(1, Math.ceil(total / limite))

  /** Enlace a otra página que conserva los filtros. */
  function pageLink(page: number) {
    const params = new URLSearchParams(searchParams)
    if (page === 1) params.delete('pagina')
    else params.set('pagina', String(page))
    return { search: params.size > 0 ? `?${params}` : '' }
  }

  let summary = countLabel(total)
  if (total === 0) {
    summary = filtered
      ? 'Ningún alquiler coincide con los filtros.'
      : 'Aún no hay alquileres registrados.'
  }

  return (
    <div className="alquileres">
      <title>Alquileres — Equitrak</title>
      <div className="alquileres-header">
        <h1>Alquileres</h1>
        <ButtonLink to="/alquileres/nuevo">Nueva reserva</ButtonLink>
      </div>
      <FiltrosAlquileres clientes={clientes} />
      <p role="status">{summary}</p>
      {datos.length > 0 ? (
        <div
          className="alquileres-table"
          role="region"
          aria-label="Lista de alquileres"
          tabIndex={0}
        >
          <table>
            <caption className="visually-hidden">Alquileres</caption>
            <thead>
              <tr>
                <th scope="col">N.º</th>
                <th scope="col">Cliente</th>
                <th scope="col">Obra</th>
                <th scope="col">Desde</th>
                <th scope="col">Hasta</th>
                <th scope="col">Estado</th>
                <th scope="col" className="alquileres-number">
                  Total estimado
                </th>
              </tr>
            </thead>
            <tbody>
              {datos.map(
                ({ id, cliente, obra, fechaInicio, fechaFin, estado, vencido, total: importe }) => (
                  <tr key={id}>
                    <td className="alquileres-nowrap">
                      <Link to={`/alquileres/${id}`}>{`n.º ${id}`}</Link>
                    </td>
                    <td>{cliente}</td>
                    <td>{obra}</td>
                    <td className="alquileres-nowrap">{formatearDia(fechaInicio)}</td>
                    <td className="alquileres-nowrap">{formatearDia(fechaFin)}</td>
                    <td>
                      <EstadoDelAlquiler estado={estado} vencido={vencido} />
                    </td>
                    <td className="alquileres-number">{formatearLempiras(importe)}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      ) : null}
      {totalPages > 1 ? (
        <nav className="alquileres-pagination" aria-label="Paginación">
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
