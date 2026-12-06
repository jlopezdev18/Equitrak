interface StatusBadgeProps {
  active: boolean
}

/** Estado del cliente con texto, no solo con color. */
export default function StatusBadge({ active }: StatusBadgeProps) {
  return (
    <span className="clientes-badge" data-active={active}>
      {active ? 'Activo' : 'Inactivo'}
    </span>
  )
}
