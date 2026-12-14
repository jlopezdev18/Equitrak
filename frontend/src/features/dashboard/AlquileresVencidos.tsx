import type { LineaVencidaDelDashboard } from '@equitrak/shared'
import { TriangleAlert } from 'lucide-react'
import Badge from '../../components/ui/Badge.tsx'
import { formatearDias } from '../alquileres/formato.ts'
import DashboardSection from './DashboardSection.tsx'
import LineaResumida from './LineaResumida.tsx'

interface AlquileresVencidosProps {
  /** Líneas vencidas, ya ordenadas por la API de la más atrasada a la menos; al menos una. */
  vencidos: LineaVencidaDelDashboard[]
}

/** «2 equipos sin devolver. El más atrasado lleva 10 días.» */
function resumen(vencidos: LineaVencidaDelDashboard[]): string {
  const equipos = vencidos.length === 1 ? '1 equipo' : `${vencidos.length} equipos`
  const masAtrasado = vencidos[0]?.diasDeAtraso ?? 0
  return `${equipos} sin devolver. El más atrasado lleva ${formatearDias(masAtrasado)}.`
}

/**
 * Aviso destacado con las líneas entregadas que pasaron su fecha de fin sin
 * volver, y sus días de atraso. Solo se muestra si hay alguna.
 */
export default function AlquileresVencidos({ vencidos }: AlquileresVencidosProps) {
  return (
    <DashboardSection
      className="dashboard-vencidos"
      title={
        <>
          <span className="dashboard-vencidos-icono" aria-hidden="true">
            <TriangleAlert />
          </span>
          Alquileres vencidos
        </>
      }
    >
      <p className="dashboard-vencidos-resumen">{resumen(vencidos)}</p>
      <ul className="dashboard-lineas">
        {vencidos.map((linea) => (
          <LineaResumida key={linea.id} linea={linea}>
            <Badge tone="danger">{`${formatearDias(linea.diasDeAtraso)} de atraso`}</Badge>
          </LineaResumida>
        ))}
      </ul>
    </DashboardSection>
  )
}
