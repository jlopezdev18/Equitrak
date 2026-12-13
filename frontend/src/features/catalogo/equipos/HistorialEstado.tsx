import type { PaginaHistorial } from '@equitrak/shared'
import { useId } from 'react'
import { Link, useSearchParams } from 'react-router'
import EstadoBadge from './EstadoBadge.tsx'
import { formatearFechaHora } from './formato.ts'

/**
 * Historial de estado del equipo, del cambio más reciente al más antiguo, con la
 * página en la URL (`?pagina=`). Solo se consulta: no se edita ni se borra.
 */
export default function HistorialEstado({ historial }: { historial: PaginaHistorial }) {
  const { datos, pagina, limite, total } = historial
  const headingId = useId()
  const [searchParams] = useSearchParams()
  const totalPages = Math.max(1, Math.ceil(total / limite))

  /** Enlace a otra página del historial que conserva el resto de la URL. */
  function pageLink(page: number) {
    const params = new URLSearchParams(searchParams)
    if (page === 1) params.delete('pagina')
    else params.set('pagina', String(page))
    return { search: params.size > 0 ? `?${params}` : '' }
  }

  return (
    <section className="equipos-section" aria-labelledby={headingId}>
      <h2 id={headingId}>Historial de estado</h2>
      {datos.length === 0 ? (
        <p>Aún no hay cambios registrados.</p>
      ) : (
        <div
          className="equipos-table"
          role="region"
          aria-label="Tabla del historial de estado"
          tabIndex={0}
        >
          <table>
            <caption className="equipos-visually-hidden">Historial de estado</caption>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Estado anterior</th>
                <th scope="col">Estado nuevo</th>
                <th scope="col">Ubicación</th>
                <th scope="col">Nota</th>
                <th scope="col">Responsable</th>
              </tr>
            </thead>
            <tbody>
              {datos.map(
                ({ id, creadoEn, estadoAnterior, estadoNuevo, ubicacion, nota, personal }) => (
                  <tr key={id}>
                    <td className="equipos-nowrap">
                      <time dateTime={creadoEn}>{formatearFechaHora(creadoEn)}</time>
                    </td>
                    <td>{estadoAnterior ? <EstadoBadge estado={estadoAnterior} /> : '—'}</td>
                    <td>
                      <EstadoBadge estado={estadoNuevo} />
                    </td>
                    <td className="equipos-wrap">{ubicacion}</td>
                    <td className="equipos-wrap">{nota ?? '—'}</td>
                    <td>{personal}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
      {totalPages > 1 ? (
        <nav className="equipos-pagination" aria-label="Páginas del historial">
          {pagina > 1 ? (
            <Link to={pageLink(pagina - 1)} rel="prev" preventScrollReset>
              Anterior
            </Link>
          ) : null}
          <span>{`Página ${pagina} de ${totalPages}`}</span>
          {pagina < totalPages ? (
            <Link to={pageLink(pagina + 1)} rel="next" preventScrollReset>
              Siguiente
            </Link>
          ) : null}
        </nav>
      ) : null}
    </section>
  )
}
