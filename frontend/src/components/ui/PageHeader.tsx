import type { ReactNode } from 'react'
import Breadcrumbs, { type Breadcrumb } from './Breadcrumbs.tsx'
import './PageHeader.css'

interface PageHeaderProps {
  title: ReactNode
  description?: ReactNode
  /** Ruta hasta la página, para las vistas de detalle; la última miga es la actual. */
  breadcrumbs?: Breadcrumb[]
  /** Las acciones de la página, como «Registrar equipo». */
  children?: ReactNode
}

/** Encabezado de una vista: sus migas de pan, su `h1`, una descripción corta y sus acciones. */
export default function PageHeader({ title, description, breadcrumbs, children }: PageHeaderProps) {
  return (
    <header className="ui-page-header">
      {breadcrumbs ? <Breadcrumbs items={breadcrumbs} /> : null}
      <div className="ui-page-header-text">
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {children ? <div className="ui-page-header-actions">{children}</div> : null}
    </header>
  )
}
