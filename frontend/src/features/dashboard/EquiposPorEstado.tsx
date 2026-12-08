import { estadosMostrados, type EstadoMostrado } from '@equitrak/shared'
import { Link } from 'react-router'
import { estadoLabels } from '../catalogo/equipos/formato.ts'
import DashboardSection from './DashboardSection.tsx'

interface EquiposPorEstadoProps {
  totales: Record<EstadoMostrado, number>
}

/** Número de equipos en cada estado mostrado, cada uno enlazado a la lista de equipos filtrada. */
export default function EquiposPorEstado({ totales }: EquiposPorEstadoProps) {
  const sinEquipos = estadosMostrados.every((estado) => totales[estado] === 0)

  return (
    <DashboardSection title="Equipos por estado" level={2}>
      {sinEquipos ? (
        <>
          <p className="dashboard-empty">Aún no hay equipos registrados.</p>
          <Link className="dashboard-link" to="/equipos/nuevo">
            Registrar un equipo
          </Link>
        </>
      ) : (
        <ul className="dashboard-estados">
          {estadosMostrados.map((estado) => (
            <li key={estado}>
              <Link
                className="dashboard-estado"
                data-estado={estado}
                to={`/equipos?estado=${estado}`}
              >
                <span className="dashboard-estado-label">{estadoLabels[estado]}</span>{' '}
                <span className="dashboard-estado-total">{totales[estado]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardSection>
  )
}
