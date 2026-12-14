import type { ReactNode } from 'react'
import './ActionBar.css'

interface ActionBarProps {
  /** Nombre del grupo para los lectores de pantalla, como «Acciones del formulario». */
  label?: string
  /** Los botones del formulario: primero la acción principal, luego «Cancelar». */
  children: ReactNode
}

/**
 * Barra de acciones de un formulario largo, fija al pie de la ventana mientras
 * se recorre el formulario. Es `sticky`, no `fixed`: al llegar al final queda
 * debajo del último campo, y el `scroll-padding` de la página evita que tape
 * el campo enfocado (WCAG 2.4.11).
 */
export default function ActionBar({ label = 'Acciones del formulario', children }: ActionBarProps) {
  return (
    <div className="ui-action-bar" role="group" aria-label={label}>
      {children}
    </div>
  )
}
