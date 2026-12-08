import type { TrabajoDelDia as Trabajo } from '@equitrak/shared'
import { formatearDia } from '../alquileres/formato.ts'
import DashboardSection from './DashboardSection.tsx'
import LineaResumida from './LineaResumida.tsx'
import ListaDeLineas from './ListaDeLineas.tsx'

interface TrabajoDelDiaProps {
  /** El día, que da nombre a la sección y a sus mensajes vacíos. */
  titulo: 'Hoy' | 'Mañana'
  trabajo: Trabajo
}

/** Entregas y devoluciones previstas para un día, con su fecha en Tegucigalpa. */
export default function TrabajoDelDia({ titulo, trabajo }: TrabajoDelDiaProps) {
  const { fecha, entregas, devoluciones } = trabajo
  const dia = titulo.toLowerCase()

  return (
    <DashboardSection title={titulo} level={2}>
      <p className="dashboard-fecha">
        <time dateTime={fecha}>{formatearDia(fecha)}</time>
      </p>
      <DashboardSection title="Entregas" level={3}>
        <ListaDeLineas vacia={`No hay entregas previstas para ${dia}.`}>
          {entregas.map((linea) => (
            <LineaResumida key={linea.id} linea={linea} />
          ))}
        </ListaDeLineas>
      </DashboardSection>
      <DashboardSection title="Devoluciones" level={3}>
        <ListaDeLineas vacia={`No hay devoluciones previstas para ${dia}.`}>
          {devoluciones.map((linea) => (
            <LineaResumida key={linea.id} linea={linea} />
          ))}
        </ListaDeLineas>
      </DashboardSection>
    </DashboardSection>
  )
}
