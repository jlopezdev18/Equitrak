import { ViewTransition } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'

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
 *
 * Al cambiar de pestaña, el subrayado se desliza a la nueva y el reporte se
 * funde con el siguiente. La clave por ruta limita el fundido al cambio de
 * reporte: los filtros cambian la URL sin animarlo. Las clases de cada
 * transición están en `reportes.css`.
 */
export default function ReportesLayout() {
  const { pathname } = useLocation()

  return (
    <div className="reportes">
      <nav className="reportes-tabs" aria-label="Tipos de reporte">
        <ul>
          {pestanas.map(({ to, label }) => (
            <li key={to}>
              <NavLink to={to}>
                {({ isActive }) => (
                  <>
                    {label}
                    {isActive ? (
                      <ViewTransition name="reportes-pestana-actual" share="reportes-deslizar">
                        <span className="reportes-tabs-indicador" aria-hidden="true" />
                      </ViewTransition>
                    ) : null}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <ViewTransition key={pathname} enter="reportes-fundido" exit="reportes-fundido" update="none">
        <Outlet />
      </ViewTransition>
    </div>
  )
}
