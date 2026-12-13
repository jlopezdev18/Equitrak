import { Link, useLoaderData, useSearchParams } from 'react-router'
import ClientSearch from './ClientSearch.tsx'
import { clientTypeLabels, formatPhone } from './format.ts'
import type { clientsLoader } from './loaders.ts'
import StatusBadge from './StatusBadge.tsx'
import ButtonLink from '../../components/ui/ButtonLink.tsx'

function countLabel(total: number): string {
  return total === 1 ? '1 cliente' : `${total} clientes`
}

export default function ClientListPage() {
  const { datos, pagina, limite, total } = useLoaderData<typeof clientsLoader>()
  const [searchParams] = useSearchParams()
  const filtered = searchParams.has('busqueda') || searchParams.has('activo')
  const totalPages = Math.max(1, Math.ceil(total / limite))

  /** Enlace a otra página que conserva la búsqueda y el filtro. */
  function pageLink(page: number) {
    const params = new URLSearchParams(searchParams)
    if (page === 1) params.delete('pagina')
    else params.set('pagina', String(page))
    return { search: params.size > 0 ? `?${params}` : '' }
  }

  let summary = countLabel(total)
  if (total === 0) {
    summary = filtered
      ? 'Ningún cliente coincide con la búsqueda.'
      : 'Aún no hay clientes registrados.'
  }

  return (
    <div className="clientes">
      <title>Clientes — Equitrak</title>
      <div className="clientes-header">
        <h1>Clientes</h1>
        <ButtonLink to="/clientes/nuevo">Nuevo cliente</ButtonLink>
      </div>
      <ClientSearch />
      <p role="status">{summary}</p>
      {datos.length > 0 ? (
        <div className="clientes-table" role="region" aria-label="Lista de clientes" tabIndex={0}>
          <table>
            <caption className="visually-hidden">Clientes</caption>
            <thead>
              <tr>
                <th scope="col">Nombre</th>
                <th scope="col">Tipo</th>
                <th scope="col">Documento</th>
                <th scope="col">Teléfono</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {datos.map(({ id, nombre, tipo, documento, telefono, activo }) => (
                <tr key={id}>
                  <td>
                    <Link to={`/clientes/${id}`}>{nombre}</Link>
                  </td>
                  <td>{clientTypeLabels[tipo]}</td>
                  <td>{documento}</td>
                  <td className="clientes-nowrap">{formatPhone(telefono)}</td>
                  <td>
                    <StatusBadge active={activo} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {totalPages > 1 ? (
        <nav className="clientes-pagination" aria-label="Paginación">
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
