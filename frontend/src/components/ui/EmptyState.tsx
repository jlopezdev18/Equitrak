import type { ReactNode } from 'react'
import './EmptyState.css'

interface EmptyStateProps {
  /** Lo que falta, en una frase: «Todavía no hay clientes.» */
  title: string
  /** Un icono decorativo; se oculta a los lectores de pantalla. */
  icon?: ReactNode
  /** Una explicación y la acción para empezar. */
  children?: ReactNode
}

/** Mensaje de una lista o vista sin datos, con la acción que la llena. */
export default function EmptyState({ title, icon, children }: EmptyStateProps) {
  return (
    <div className="ui-empty-state">
      {icon ? (
        <span className="ui-empty-state-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <p className="ui-empty-state-title">{title}</p>
      {children}
    </div>
  )
}
