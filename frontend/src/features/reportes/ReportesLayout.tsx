import { NavLink, Outlet } from 'react-router'

/** Una pestaña por reporte, en el orden en que se ofrecen. */
const pestanas = [
  { to: '/reportes/utilizacion', label: 'Utilización' },
  { to: '/reportes/ingresos', label: 'Ingresos' },
  { to: '/reportes/vencidos', label: 'Alquileres vencidos' },
  { to: '/reportes/mantenimiento', label: 'Equipos en mantenimiento' },
] as const

/**
 * Marco de los reportes: las pestañas, que son enlaces porque cada reporte tiene
 * su URL, y el reporte abierto. NavLink marca la pestaña actual con
 * `aria-current="page"`.
 */
export default function ReportesLayout() {
  return (
    <div className="reportes">
      <nav className="reportes-tabs" aria-label="Tipos de reporte">
        <ul>
          {pestanas.map(({ to, label }) => (
            <li key={to}>
              <NavLink to={to}>{label}</NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <Outlet />
    </div>
  )
}
