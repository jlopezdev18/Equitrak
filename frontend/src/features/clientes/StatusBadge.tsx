import Badge from '../../components/ui/Badge.tsx'

interface StatusBadgeProps {
  active: boolean
}

/** Estado del cliente con texto, no solo con color. */
export default function StatusBadge({ active }: StatusBadgeProps) {
  return <Badge tone={active ? 'success' : 'neutral'}>{active ? 'Activo' : 'Inactivo'}</Badge>
}
