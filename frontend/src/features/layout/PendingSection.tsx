interface PendingSectionProps {
  title: string
}

/** Página de una sección cuyo módulo aún no existe; la sustituye su card. */
export default function PendingSection({ title }: PendingSectionProps) {
  return (
    <>
      <title>{`${title} — Equitrak`}</title>
      <h1>{title}</h1>
      <p>Esta sección estará disponible próximamente.</p>
    </>
  )
}
