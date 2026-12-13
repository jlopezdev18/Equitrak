import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import './Breadcrumbs.css'

export interface Breadcrumb {
  label: string
  /** Sin destino, es la página actual. */
  to?: string
}

interface BreadcrumbsProps {
  items: Breadcrumb[]
}

/**
 * Ruta desde la sección hasta la página actual. En móvil solo queda el enlace
 * al nivel anterior, como «‹ Equipos».
 */
export default function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav className="ui-breadcrumbs" aria-label="Migas de pan">
      <ol>
        {items.map(({ label, to }, index) => (
          <li key={`${index}-${label}`}>
            {index > 0 ? <ChevronRight className="ui-breadcrumbs-separator" aria-hidden /> : null}
            {to ? (
              <Link to={to}>
                <ChevronLeft className="ui-breadcrumbs-back" aria-hidden />
                {label}
              </Link>
            ) : (
              <span aria-current="page">{label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
