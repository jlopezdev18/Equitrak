import { useId, type ReactNode } from 'react'
import Card from '../../components/ui/Card.tsx'
import { classNames } from '../../components/ui/classNames.ts'

interface DashboardSectionProps {
  /** Encabezado `h2`, que también nombra la región. */
  title: ReactNode
  /** Junto al encabezado: un dato breve o un enlace, como «Ver todos los equipos». */
  aside?: ReactNode
  /** Clase de la tarjeta, para la variante de cada bloque. */
  className?: string
  children: ReactNode
}

/** Bloque del dashboard: una tarjeta nombrada por su encabezado, para encontrarla como región. */
export default function DashboardSection({
  title,
  aside,
  className,
  children,
}: DashboardSectionProps) {
  const headingId = useId()

  return (
    <Card className={classNames('dashboard-section', className)} aria-labelledby={headingId}>
      <div className="dashboard-section-header">
        <h2 id={headingId}>{title}</h2>
        {aside}
      </div>
      {children}
    </Card>
  )
}
