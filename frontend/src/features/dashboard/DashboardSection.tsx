import { useId, type ReactNode } from 'react'

interface DashboardSectionProps {
  /** Encabezado, que también nombra la región; puede llevar texto solo para lectores de pantalla. */
  title: ReactNode
  /** Nivel del encabezado: 2 para las secciones, 3 para las que van dentro de otra. */
  level: 2 | 3
  children: ReactNode
}

/** Sección del dashboard, nombrada por su encabezado para encontrarla como región. */
export default function DashboardSection({ title, level, children }: DashboardSectionProps) {
  const headingId = useId()
  const Heading = level === 2 ? 'h2' : 'h3'

  return (
    <section className={`dashboard-section dashboard-section-${level}`} aria-labelledby={headingId}>
      <Heading id={headingId}>{title}</Heading>
      {children}
    </section>
  )
}
