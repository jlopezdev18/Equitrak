import { X } from 'lucide-react'
import { useId, type ComponentPropsWithRef } from 'react'
import { Link, useSearchParams } from 'react-router'
import { classNames } from './classNames.ts'
import './BarraDeFiltros.css'

/** Un filtro aplicado: su parámetro de la URL y cómo se lee, p. ej. «Estado: Disponible». */
export interface FiltroActivo {
  param: string
  etiqueta: string
}

interface BarraDeFiltrosProps extends Omit<ComponentPropsWithRef<'form'>, 'role'> {
  /** Los filtros que la URL tiene aplicados, en el orden de los campos. */
  activos: FiltroActivo[]
}

/**
 * Barra de búsqueda y filtros de una lista: un formulario `role="search"` con sus
 * campos en una fila (que se ajusta en pantallas estrechas) y, debajo, los
 * filtros activos como chips. El formulario y sus campos son de cada sección;
 * nombre la barra con `aria-label`.
 */
export default function BarraDeFiltros({
  activos,
  className,
  children,
  ...formProps
}: BarraDeFiltrosProps) {
  return (
    <div className="ui-filter-bar">
      <form role="search" className={classNames('ui-filter-bar-form', className)} {...formProps}>
        {children}
      </form>
      <FiltrosActivos filtros={activos} />
    </div>
  )
}

/**
 * Chips de los filtros aplicados. Quitar uno, o todos con «Limpiar filtros», es un
 * enlace a la misma URL sin esos parámetros y en la primera página; los demás
 * parámetros (como una pestaña) se conservan.
 */
export function FiltrosActivos({ filtros }: { filtros: FiltroActivo[] }) {
  const [searchParams] = useSearchParams()
  const labelId = useId()
  if (filtros.length === 0) return null

  function sin(params: string[]) {
    const next = new URLSearchParams(searchParams)
    for (const param of [...params, 'pagina']) next.delete(param)
    return { search: next.size > 0 ? `?${next}` : '' }
  }

  return (
    <div className="ui-active-filters">
      <span id={labelId} className="ui-active-filters-label">
        Filtros activos:
      </span>
      <ul aria-labelledby={labelId}>
        {filtros.map(({ param, etiqueta }) => (
          <li key={param}>
            <Link
              className="ui-filter-chip"
              to={sin([param])}
              aria-label={`Quitar filtro ${etiqueta}`}
            >
              {etiqueta}
              <X aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <Link className="ui-active-filters-clear" to={sin(filtros.map(({ param }) => param))}>
        Limpiar filtros
      </Link>
    </div>
  )
}
