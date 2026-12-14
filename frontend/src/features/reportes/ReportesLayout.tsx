import { ChartColumn, CircleAlert, Cog, Gauge, Printer } from 'lucide-react'
import { ViewTransition } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import Button from '../../components/ui/Button.tsx'
import './ReportesLayout.css'

/** Una pestaña por reporte, en el orden en que se ofrecen, con su icono. */
const pestanas = [
  { to: '/reportes/utilizacion', label: 'Utilización', Icono: Gauge },
  { to: '/reportes/ingresos', label: 'Ingresos', Icono: ChartColumn },
  { to: '/reportes/vencidos', label: 'Alquileres vencidos', Icono: CircleAlert },
  { to: '/reportes/mantenimiento', label: 'Equipos en mantenimiento', Icono: Cog },
] as const

/**
 * Marco de los reportes: las pestañas, que son enlaces porque cada reporte tiene
 * su URL, el botón «Imprimir» y el reporte abierto. NavLink marca la pestaña
 * actual con `aria-current="page"`. Al imprimir, la hoja de estilos deja solo el
 * reporte, sin la navegación, las pestañas ni los filtros.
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
      <div className="reportes-cabecera">
        <nav className="reportes-tabs" aria-label="Tipos de reporte">
          <ul>
            {pestanas.map(({ to, label, Icono }) => (
              <li key={to}>
                <NavLink to={to}>
                  {({ isActive }) => (
                    <>
                      <Icono aria-hidden="true" />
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
        <Button
          type="button"
          variant="secondary"
          className="reportes-imprimir"
          onClick={() => window.print()}
        >
          <Printer aria-hidden="true" />
          Imprimir
        </Button>
      </div>
      <ViewTransition key={pathname} enter="reportes-fundido" exit="reportes-fundido" update="none">
        <Outlet />
      </ViewTransition>
    </div>
  )
}
