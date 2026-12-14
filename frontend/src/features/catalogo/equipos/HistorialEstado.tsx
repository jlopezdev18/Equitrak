import type { EntradaHistorial, PaginaHistorial } from '@equitrak/shared'
import { useId } from 'react'
import { Link, useSearchParams } from 'react-router'
import { estadoLabels, estadoTonos, formatearFechaHora } from './formato.ts'
import Card from '../../../components/ui/Card.tsx'
import Timeline, { TimelineItem } from '../../../components/ui/Timeline.tsx'

/**
 * «Antes: Disponible · Ubicación: Taller». El estado anterior se omite en el alta
 * y cuando solo cambió la ubicación.
 */
function resumenDelCambio({ estadoAnterior, estadoNuevo, ubicacion }: EntradaHistorial): string {
  const antes =
    estadoAnterior && estadoAnterior !== estadoNuevo ? `Antes: ${estadoLabels[estadoAnterior]}` : ''
  return [antes, `Ubicación: ${ubicacion}`].filter(Boolean).join(' · ')
}

/**
 * Historial de estado del equipo como línea de tiempo, del cambio más reciente
 * al más antiguo, con la página en la URL (`?pagina=`). Solo se consulta: no se
 * edita ni se borra.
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
    <Card className="equipos-card" aria-labelledby={headingId}>
      <h2 id={headingId}>Historial de estado</h2>
      {datos.length === 0 ? (
        <p>Aún no hay cambios registrados.</p>
      ) : (
        <Timeline aria-labelledby={headingId}>
          {datos.map((entrada) => (
            <TimelineItem
              key={entrada.id}
              tone={estadoTonos[entrada.estadoNuevo]}
              title={estadoLabels[entrada.estadoNuevo]}
              dateTime={entrada.creadoEn}
              time={formatearFechaHora(entrada.creadoEn)}
              author={entrada.personal}
            >
              <span>{resumenDelCambio(entrada)}</span>
              {entrada.nota ? <span>{entrada.nota}</span> : null}
            </TimelineItem>
          ))}
        </Timeline>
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
    </Card>
  )
}
