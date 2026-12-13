import type { ReactNode } from 'react'
import './PageHeader.css'

interface PageHeaderProps {
  title: ReactNode
  description?: ReactNode
  /** Las acciones de la página, como «Registrar equipo». */
  children?: ReactNode
}

/** Encabezado de una vista: su `h1`, una descripción corta y sus acciones. */
export default function PageHeader({ title, description, children }: PageHeaderProps) {
  return (
    <header className="ui-page-header">
      <div className="ui-page-header-text">
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {children ? <div className="ui-page-header-actions">{children}</div> : null}
    </header>
  )
}
