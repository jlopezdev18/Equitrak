import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { paginasVisibles } from './paginasVisibles.ts'
import VisuallyHidden from './VisuallyHidden.tsx'
import './Paginacion.css'

interface PaginacionProps {
  /** Página actual, desde 1, como la devuelve la API. */
  pagina: number
  /** Elementos por página. */
  limite: number
  /** Elementos en total, con los filtros aplicados. */
  total: number
}

/**
 * Paginación de una lista: «Mostrando 21–40 de 45», «Anterior», los números de
 * página y «Siguiente». La página vive en `?pagina=` y los enlaces conservan los
 * demás parámetros de la URL (búsqueda, filtros, pestaña); la primera página no
 * lleva `pagina`. En móvil, los números dejan paso a «Página 2 de 3» y «Anterior»
 * y «Siguiente» quedan como flechas con su texto para lectores de pantalla. No
 * aparece si todo cabe en una página.
 */
export default function Paginacion({ pagina, limite, total }: PaginacionProps) {
  const [searchParams] = useSearchParams()
  const totalPaginas = Math.max(1, Math.ceil(total / limite))
  if (totalPaginas <= 1) return null

  const desde = (pagina - 1) * limite + 1
  const hasta = Math.min(pagina * limite, total)

  function enlace(destino: number) {
    const params = new URLSearchParams(searchParams)
    if (destino === 1) params.delete('pagina')
    else params.set('pagina', String(destino))
    return { search: params.size > 0 ? `?${params}` : '' }
  }

  return (
    <nav className="ui-pagination" aria-label="Paginación">
      <span className="ui-pagination-summary">
        Mostrando <strong>{`${desde}–${hasta}`}</strong> de <strong>{total}</strong>
      </span>
      <div className="ui-pagination-controls">
        {pagina > 1 ? (
          <Link className="ui-pagination-step" to={enlace(pagina - 1)} rel="prev">
            <ChevronLeft aria-hidden="true" />
            <span className="ui-pagination-step-label">Anterior</span>
          </Link>
        ) : (
          <span className="ui-pagination-step" aria-hidden="true" data-disabled="true">
            <ChevronLeft />
            <span className="ui-pagination-step-label">Anterior</span>
          </span>
        )}
        <ol className="ui-pagination-pages">
          {paginasVisibles(pagina, totalPaginas).map((destino, index, paginas) =>
            destino === 'hueco' ? (
              // Un hueco siempre va tras un número: la primera página o la siguiente a la actual.
              <li
                key={`hueco-tras-${paginas[index - 1]}`}
                className="ui-pagination-gap"
                aria-hidden="true"
              >
                …
              </li>
            ) : (
              <li key={destino}>
                <Link
                  className="ui-pagination-page"
                  to={enlace(destino)}
                  aria-current={destino === pagina ? 'page' : undefined}
                >
                  <VisuallyHidden>Página</VisuallyHidden> {destino}
                </Link>
              </li>
            ),
          )}
        </ol>
        <span className="ui-pagination-position">{`Página ${pagina} de ${totalPaginas}`}</span>
        {pagina < totalPaginas ? (
          <Link className="ui-pagination-step" to={enlace(pagina + 1)} rel="next">
            <span className="ui-pagination-step-label">Siguiente</span>
            <ChevronRight aria-hidden="true" />
          </Link>
        ) : (
          <span className="ui-pagination-step" aria-hidden="true" data-disabled="true">
            <span className="ui-pagination-step-label">Siguiente</span>
            <ChevronRight />
          </span>
        )}
      </div>
    </nav>
  )
}
