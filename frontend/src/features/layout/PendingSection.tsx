import type { ReactNode } from 'react'

interface PendingSectionProps {
  title: string
  /** Enlaces a las partes de la sección que ya existen. */
  children?: ReactNode
}

/** Página de una sección cuyo módulo aún no existe; la sustituye su card. */
export default function PendingSection({ title, children }: PendingSectionProps) {
  return (
    <>
      <title>{`${title} — Equitrak`}</title>
      <h1>{title}</h1>
      <p>Esta sección estará disponible próximamente.</p>
      {children}
    </>
  )
}
