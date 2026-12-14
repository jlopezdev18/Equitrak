import type { ReactNode } from 'react'
import Button from '../../components/ui/Button.tsx'
import VisuallyHidden from '../../components/ui/VisuallyHidden.tsx'

interface BotonDeAccionProps {
  /** Nombre del miembro: completa el nombre accesible, como «Aprobar a Carla Mejía». */
  name: string
  /** Lo que une la acción con el nombre: «Aprobar a…», «Contraseña temporal para…». */
  preposition?: 'a' | 'para'
  busy: boolean
  /**
   * `primary` para la acción que se espera (Aprobar, Generar); `secondary` para el
   * resto, y `ghost` para la alternativa sin borde del bloque de pendientes.
   */
  variant?: 'primary' | 'secondary' | 'ghost'
  /** Texto en rojo para lo que quita el acceso: Rechazar y Desactivar. */
  danger?: boolean
  autoFocus?: boolean
  onClick: () => void
  /** El texto visible, con su icono si lo lleva. */
  children: ReactNode
}

/**
 * Botón de una acción sobre un miembro, en su fila o en el bloque de pendientes.
 * Mientras otra acción está en curso no se desactiva, para no perder el foco,
 * pero lo indica con `aria-disabled`.
 */
export default function BotonDeAccion({
  name,
  preposition = 'a',
  busy,
  variant = 'secondary',
  danger = false,
  autoFocus = false,
  onClick,
  children,
}: BotonDeAccionProps) {
  return (
    <Button
      variant={variant}
      type="button"
      className={danger ? 'personal-action-danger' : undefined}
      aria-disabled={busy || undefined}
      autoFocus={autoFocus}
      onClick={onClick}
    >
      {children}{' '}
      <VisuallyHidden>
        {preposition} {name}
      </VisuallyHidden>
    </Button>
  )
}
