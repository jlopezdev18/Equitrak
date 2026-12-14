import { estadosMostrados, type EstadoMostrado } from '@equitrak/shared'
import {
  Ban,
  Bookmark,
  CircleCheck,
  PackagePlus,
  Truck,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import EmptyState from '../../components/ui/EmptyState.tsx'
import { estadoLabels } from '../catalogo/equipos/formato.ts'
import DashboardSection from './DashboardSection.tsx'
import { porcentajesDelInventario } from './inventario.ts'

const iconos: Record<EstadoMostrado, LucideIcon> = {
  disponible: CircleCheck,
  reservado: Bookmark,
  alquilado: Truck,
  en_mantenimiento: Wrench,
  fuera_de_servicio: Ban,
}

interface InventarioProps {
  totales: Record<EstadoMostrado, number>
}

/**
 * Barra con la proporción de cada estado. Es decorativa: los mismos datos están
 * en las tarjetas. Los anchos van en atributos del SVG, sin estilos en línea.
 */
function BarraDeProporcion({ totales, total }: InventarioProps & { total: number }) {
  // Cada segmento empieza donde acaban los estados anteriores.
  const segmentos = estadosMostrados
    .map((estado, indice) => ({
      estado,
      inicio: estadosMostrados
        .slice(0, indice)
        .reduce((suma, anterior) => suma + totales[anterior], 0),
      ancho: totales[estado],
    }))
    .filter(({ ancho }) => ancho > 0)

  return (
    <svg
      className="dashboard-barra"
      viewBox={`0 0 ${total} 1`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {segmentos.map(({ estado, inicio, ancho }) => (
        <rect key={estado} data-estado={estado} x={inicio} y={0} width={ancho} height={1} />
      ))}
    </svg>
  )
}

/**
 * Equipos en cada estado mostrado, con su porcentaje del inventario, cada uno
 * enlazado a la lista de equipos filtrada.
 */
export default function Inventario({ totales }: InventarioProps) {
  const total = estadosMostrados.reduce((suma, estado) => suma + totales[estado], 0)
  const porcentajes = porcentajesDelInventario(totales)

  if (total === 0) {
    return (
      <DashboardSection title="Inventario">
        <EmptyState title="Aún no hay equipos registrados." icon={<PackagePlus />}>
          <ButtonLink to="/equipos/nuevo">Registrar un equipo</ButtonLink>
        </EmptyState>
      </DashboardSection>
    )
  }

  return (
    <DashboardSection
      title="Inventario"
      aside={
        <p className="dashboard-section-aside">
          <span className="dashboard-total">{total === 1 ? '1 equipo' : `${total} equipos`}</span>
          <Link className="dashboard-link" to="/equipos">
            Ver todos los equipos
          </Link>
        </p>
      }
    >
      <BarraDeProporcion totales={totales} total={total} />
      <ul className="dashboard-estados">
        {estadosMostrados.map((estado) => {
          const Icono = iconos[estado]
          return (
            <li key={estado}>
              <Link
                className="dashboard-estado"
                data-estado={estado}
                to={`/equipos?estado=${estado}`}
              >
                <span className="dashboard-estado-label">
                  <Icono aria-hidden />
                  {estadoLabels[estado]}
                </span>{' '}
                <strong className="dashboard-estado-total">{totales[estado]}</strong>{' '}
                <span className="dashboard-estado-porcentaje">{`${porcentajes[estado]} % del inventario`}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </DashboardSection>
  )
}
