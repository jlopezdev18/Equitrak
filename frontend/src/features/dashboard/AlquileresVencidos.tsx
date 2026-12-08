import type { LineaVencidaDelDashboard } from '@equitrak/shared'
import { formatearDias } from '../alquileres/formato.ts'
import DashboardSection from './DashboardSection.tsx'
import LineaResumida from './LineaResumida.tsx'
import ListaDeLineas from './ListaDeLineas.tsx'

interface AlquileresVencidosProps {
  /** Líneas vencidas, ya ordenadas por la API de la más atrasada a la menos. */
  vencidos: LineaVencidaDelDashboard[]
}

/** Líneas entregadas que pasaron su fecha de fin sin volver, con sus días de atraso. */
export default function AlquileresVencidos({ vencidos }: AlquileresVencidosProps) {
  return (
    <DashboardSection title="Alquileres vencidos" level={2}>
      <ListaDeLineas vacia="No hay alquileres vencidos.">
        {vencidos.map((linea) => (
          <LineaResumida key={linea.id} linea={linea}>
            <p className="dashboard-atraso">{`${formatearDias(linea.diasDeAtraso)} de atraso`}</p>
          </LineaResumida>
        ))}
      </ListaDeLineas>
    </DashboardSection>
  )
}
