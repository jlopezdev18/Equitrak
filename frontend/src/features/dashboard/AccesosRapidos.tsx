import {
  Banknote,
  CalendarPlus,
  PackagePlus,
  UserPlus,
  UserRoundPlus,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router'
import type { CurrentAccount } from '../auth/session.ts'
import DashboardSection from './DashboardSection.tsx'

interface Acceso {
  to: string
  label: string
  icon: LucideIcon
  /** Solo el admin lo ve: la API rechaza la acción a un empleado. */
  adminOnly?: boolean
}

/**
 * Tareas frecuentes, en su orden. Las cuatro primeras son del trabajo diario de
 * todo el personal (manual de usuario); crear empleados es solo del admin.
 * «Registrar pago» abre las facturas con saldo pendiente, porque el pago se
 * registra en el detalle de cada factura.
 */
const accesos: readonly Acceso[] = [
  { to: '/alquileres/nuevo', label: 'Nueva reserva', icon: CalendarPlus },
  { to: '/equipos/nuevo', label: 'Registrar equipo', icon: PackagePlus },
  { to: '/clientes/nuevo', label: 'Nuevo cliente', icon: UserPlus },
  { to: '/facturas?pago=pendiente', label: 'Registrar pago', icon: Banknote },
  { to: '/personal', label: 'Crear empleado', icon: UserRoundPlus, adminOnly: true },
]

/** Enlaces a las tareas frecuentes que permite el rol de la cuenta. */
export default function AccesosRapidos({ rol }: { rol: CurrentAccount['rol'] }) {
  const visibles = accesos.filter(({ adminOnly }) => !adminOnly || rol === 'admin')

  return (
    <DashboardSection title="Accesos rápidos">
      <ul className="dashboard-accesos">
        {visibles.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <Link className="dashboard-acceso" to={to}>
              <Icon aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </DashboardSection>
  )
}
