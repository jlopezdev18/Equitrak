import type { ReactNode } from 'react'
import './Badge.css'

/**
 * Tonos de estado definidos en index.css (`--tone-*`). Cada sección asigna sus
 * estados a un tono: p. ej. equipo disponible, factura pagada y orden cerrada
 * usan `success`.
 */
export type BadgeTone =
  'success' | 'info' | 'reserved' | 'warning' | 'danger' | 'neutral' | 'brand' | 'accent'

interface BadgeProps {
  tone: BadgeTone
  children: ReactNode
}

/** Etiqueta corta con el estado de un registro. */
export default function Badge({ tone, children }: BadgeProps) {
  return (
    <span className="ui-badge" data-tone={tone}>
      {children}
    </span>
  )
}
