import {
  CalendarDays,
  ChartColumn,
  Cog,
  FileText,
  LayoutDashboard,
  UserRound,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

/** Grupos de la barra lateral, en su orden. */
export const sectionGroups = ['Operación', 'Administración'] as const

export type SectionGroup = (typeof sectionGroups)[number]

export interface Section {
  path: string
  label: string
  /** Grupo de la barra lateral en el que aparece. */
  group: SectionGroup
  icon: LucideIcon
  /** Solo el admin ve el enlace; un empleado que abre la URL ve un aviso. */
  adminOnly?: boolean
}

/** Secciones de la navegación principal, en su orden. */
export const sections: readonly Section[] = [
  { path: 'dashboard', label: 'Dashboard', group: 'Operación', icon: LayoutDashboard },
  { path: 'equipos', label: 'Equipos', group: 'Operación', icon: Wrench },
  { path: 'clientes', label: 'Clientes', group: 'Operación', icon: Users },
  { path: 'alquileres', label: 'Alquileres', group: 'Operación', icon: CalendarDays },
  { path: 'facturas', label: 'Facturas', group: 'Operación', icon: FileText },
  { path: 'mantenimiento', label: 'Mantenimiento', group: 'Operación', icon: Cog },
  {
    path: 'personal',
    label: 'Personal',
    group: 'Administración',
    icon: UserRound,
    adminOnly: true,
  },
  {
    path: 'reportes',
    label: 'Reportes',
    group: 'Administración',
    icon: ChartColumn,
    adminOnly: true,
  },
]
