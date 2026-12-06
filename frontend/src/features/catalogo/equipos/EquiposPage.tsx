import { formatearLempiras } from '@equitrak/shared'
import { Link, useLoaderData, useSearchParams } from 'react-router'
import EquiposBusqueda from './EquiposBusqueda.tsx'
import EstadoFisicoBadge from './EstadoFisicoBadge.tsx'
import type { equiposLoader } from './loaders.ts'

function countLabel(total: number): string {
  return total === 1 ? '1 equipo' : `${total} equipos`
}

/** Parámetros de la URL que filtran la lista. */
const filterParams = ['busqueda', 'categoria', 'estado']

export default function EquiposPage() {
  const { equipos, categorias } = useLoaderData<typeof equiposLoader>()
  const { datos, pagina, limite, total } = equipos
  const [searchParams] = useSearchParams()
  const filtered = filterParams.some((name) => searchParams.has(name))
  const totalPages = Math.max(1, Math.ceil(total / limite))

  /** Enlace a otra página que conserva la búsqueda y los filtros. */
  function pageLink(page: number) {
    const params = new URLSearchParams(searchParams)
    if (page === 1) params.delete('pagina')
    else params.set('pagina', String(page))
    return { search: params.size > 0 ? `?${params}` : '' }
  }

  let summary = countLabel(total)
  if (total === 0) {
    summary = filtered
      ? 'Ningún equipo coincide con la búsqueda.'
      : 'Aún no hay equipos registrados.'
  }

  return (
    <div className="equipos">
      <title>Equipos — Equitrak</title>
      <div className="equipos-header">
        <h1>Equipos</h1>
        <div className="equipos-actions">
          <Link className="equipos-button equipos-button-secondary" to="/equipos/categorias">
            Categorías
          </Link>
          <Link className="equipos-button" to="/equipos/nuevo">
            Nuevo equipo
          </Link>
        </div>
      </div>
      <EquiposBusqueda categorias={categorias} />
      <p role="status">{summary}</p>
      {datos.length > 0 ? (
        <div className="equipos-table" role="region" aria-label="Lista de equipos" tabIndex={0}>
          <table>
            <caption className="equipos-visually-hidden">Equipos</caption>
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Nombre</th>
                <th scope="col">Categoría</th>
                <th scope="col">Número de serie</th>
                <th scope="col" className="equipos-amount">
                  Tarifa diaria
                </th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {datos.map(
                ({
                  id,
                  codigoInterno,
                  nombre,
                  categoria,
                  numeroSerie,
                  tarifaDiaria,
                  estadoFisico,
                }) => (
                  <tr key={id}>
                    <td className="equipos-nowrap">{codigoInterno}</td>
                    <td>
                      <Link to={`/equipos/${id}`}>{nombre}</Link>
                    </td>
                    <td>{categoria}</td>
                    <td className="equipos-nowrap">{numeroSerie}</td>
                    <td className="equipos-amount equipos-nowrap">
                      {formatearLempiras(tarifaDiaria)}
                    </td>
                    <td>
                      <EstadoFisicoBadge estado={estadoFisico} />
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      ) : null}
      {totalPages > 1 ? (
        <nav className="equipos-pagination" aria-label="Paginación">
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
