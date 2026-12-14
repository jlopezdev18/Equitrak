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
   * pestaña actual se desliza a la nueva al cambiar; sin él, cambia sin animar.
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
          {pestana.actual ? <Indicador transicion={transicion} /> : null}
          <span className="ui-tabs-label">{pestana.etiqueta}</span>
        </Link>
      ))}
    </nav>
  )
}

/** Fondo de la pestaña actual: un elemento propio para que pueda deslizarse. */
function Indicador({ transicion }: { transicion: string | undefined }) {
  const indicador = <span className="ui-tabs-indicator" aria-hidden="true" />
  if (!transicion) return indicador
  return (
    <ViewTransition name={transicion} share="ui-tabs-deslizar">
      {indicador}
    </ViewTransition>
  )
}
