import { ViewTransition } from 'react'
import { Link, type To } from 'react-router'
import './PestanasDeFiltro.css'

/** Una pestaña: su texto, la URL de la lista con ese filtro y si es la actual. */
export interface Pestana {
  etiqueta: string
  to: To
  actual: boolean
}

interface PestanasDeFiltroProps {
  /** Nombre accesible de la navegación, p. ej. «Filtrar facturas». */
  etiqueta: string
  pestanas: Pestana[]
  /**
   * Nombre de la transición de vista del indicador. Con él, el fondo de la
   * pestaña actual, con su texto, se desliza a la nueva al cambiar; sin él,
   * cambia sin animar.
   * Debe ser único en la página.
   */
  transicion?: string
}

/**
 * Filtro de una lista en pestañas segmentadas. Cada pestaña es un enlace a la
 * lista con su filtro en la URL, y la actual lleva `aria-current="page"`. La
 * página decide qué parámetros forman cada URL (y si quitan `pagina`).
 */
export default function PestanasDeFiltro({
  etiqueta,
  pestanas,
  transicion,
}: PestanasDeFiltroProps) {
  return (
    <nav className="ui-tabs" aria-label={etiqueta}>
      {pestanas.map((pestana) => (
        <Link
          key={pestana.etiqueta}
          className="ui-tabs-tab"
          to={pestana.to}
          aria-current={pestana.actual ? 'page' : undefined}
        >
          {pestana.actual ? (
            <Actual transicion={transicion}>{pestana.etiqueta}</Actual>
          ) : (
            <span className="ui-tabs-label">{pestana.etiqueta}</span>
          )}
        </Link>
      ))}
    </nav>
  )
}

/**
 * Texto de la pestaña actual sobre su fondo. Van en el mismo elemento para que
 * la transición de vista los capture juntos: si el fondo tuviera su propio
 * nombre de transición, su instantánea taparía el texto mientras se desliza.
 */
function Actual({ transicion, children }: { transicion: string | undefined; children: string }) {
  const actual = <span className="ui-tabs-label ui-tabs-current">{children}</span>
  if (!transicion) return actual
  return (
    <ViewTransition name={transicion} share="ui-tabs-deslizar">
      {actual}
    </ViewTransition>
  )
}
