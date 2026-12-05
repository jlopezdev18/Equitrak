export interface Section {
  path: string
  label: string
  /** Solo el admin ve el enlace; un empleado que abre la URL ve un aviso. */
  adminOnly?: boolean
}

/** Secciones de la navegación principal, en su orden. */
export const sections: readonly Section[] = [
  { path: 'dashboard', label: 'Dashboard' },
  { path: 'equipos', label: 'Equipos' },
  { path: 'clientes', label: 'Clientes' },
  { path: 'alquileres', label: 'Alquileres' },
  { path: 'facturas', label: 'Facturas' },
  { path: 'mantenimiento', label: 'Mantenimiento' },
  { path: 'personal', label: 'Personal', adminOnly: true },
  { path: 'reportes', label: 'Reportes', adminOnly: true },
]
