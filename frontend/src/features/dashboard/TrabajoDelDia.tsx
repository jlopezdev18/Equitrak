import type { TrabajoDelDia as Trabajo } from '@equitrak/shared'
import { formatearDia } from '../alquileres/formato.ts'
import DashboardSection from './DashboardSection.tsx'
import LineaResumida from './LineaResumida.tsx'
import ListaDeLineas from './ListaDeLineas.tsx'
import VisuallyHidden from '../../components/ui/VisuallyHidden.tsx'

interface TrabajoDelDiaProps {
  /** El día, que da nombre a la sección y a sus mensajes vacíos. */
  titulo: 'Hoy' | 'Mañana'
  trabajo: Trabajo
}

/**
 * Encabezado visible («Entregas») que nombra su región con el día («Entregas de
 * hoy»): las de hoy y las de mañana no comparten nombre.
 */
function ConDia({ texto, dia }: { texto: string; dia: string }) {
  return (
    <>
      {texto} <VisuallyHidden>de {dia}</VisuallyHidden>
    </>
  )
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
      <DashboardSection title={<ConDia texto="Entregas" dia={dia} />} level={3}>
        <ListaDeLineas vacia={`No hay entregas previstas para ${dia}.`}>
          {entregas.map((linea) => (
            <LineaResumida key={linea.id} linea={linea} />
          ))}
        </ListaDeLineas>
      </DashboardSection>
      <DashboardSection title={<ConDia texto="Devoluciones" dia={dia} />} level={3}>
        <ListaDeLineas vacia={`No hay devoluciones previstas para ${dia}.`}>
          {devoluciones.map((linea) => (
            <LineaResumida key={linea.id} linea={linea} />
          ))}
        </ListaDeLineas>
      </DashboardSection>
    </DashboardSection>
  )
}
