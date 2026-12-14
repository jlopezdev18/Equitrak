import { formatearLempiras, type OrdenMantenimiento, type PaginaOrdenes } from '@equitrak/shared'
import { useId } from 'react'
import { Link } from 'react-router'
import { formatearDia } from '../../alquileres/formato.ts'
import { estadoOrdenLabels, tipoLabels } from '../../mantenimiento/formato.ts'
import Badge from '../../../components/ui/Badge.tsx'
import Card from '../../../components/ui/Card.tsx'
import CompactList, { CompactListItem } from '../../../components/ui/CompactList.tsx'
import VisuallyHidden from '../../../components/ui/VisuallyHidden.tsx'

/** «Abierta el 7 dic 2026» o «Del 2 nov 2026 al 4 nov 2026». */
function fechasDeLaOrden({ fechaApertura, fechaCierre }: OrdenMantenimiento): string {
  return fechaCierre
    ? `Del ${formatearDia(fechaApertura)} al ${formatearDia(fechaCierre)}`
    : `Abierta el ${formatearDia(fechaApertura)}`
}

/**
 * Órdenes de mantenimiento del equipo como lista compacta, de la abierta más
 * recientemente a la más antigua, cada una enlazada a su detalle. La acción de
 * abrir una nueva está en la cabecera del detalle.
 */
export default function OrdenesDeMantenimiento({ ordenes }: { ordenes: PaginaOrdenes }) {
  const headingId = useId()
  const { datos, total } = ordenes

  return (
    <Card className="equipos-card" aria-labelledby={headingId}>
      <h2 id={headingId}>Órdenes de mantenimiento</h2>
      {datos.length === 0 ? (
        <p>Este equipo no tiene órdenes de mantenimiento.</p>
      ) : (
        <CompactList aria-labelledby={headingId}>
          {datos.map((orden) => (
            <CompactListItem
              key={orden.id}
              title={<Link to={`/mantenimiento/${orden.id}`}>{`Orden n.º ${orden.id}`}</Link>}
              aside={
                <>
                  <Badge tone={orden.estado === 'abierta' ? 'warning' : 'success'}>
                    {estadoOrdenLabels[orden.estado]}
                  </Badge>
                  {orden.costo ? (
                    <span>
                      <VisuallyHidden>Coste: </VisuallyHidden>
                      {formatearLempiras(orden.costo)}
                    </span>
                  ) : null}
                </>
              }
            >
              <span>{`${tipoLabels[orden.tipo]} · ${orden.descripcion}`}</span>
              <span>{fechasDeLaOrden(orden)}</span>
            </CompactListItem>
          ))}
        </CompactList>
      )}
      {total > datos.length ? (
        <p className="equipos-hint">{`Se muestran las ${datos.length} más recientes de ${total}.`}</p>
      ) : null}
    </Card>
  )
}
