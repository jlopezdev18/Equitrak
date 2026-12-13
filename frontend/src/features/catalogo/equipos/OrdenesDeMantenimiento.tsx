import { formatearLempiras, type EstadoFisico, type PaginaOrdenes } from '@equitrak/shared'
import { useId } from 'react'
import { Link } from 'react-router'
import { formatearDia } from '../../alquileres/formato.ts'
import { estadoOrdenLabels, tipoLabels } from '../../mantenimiento/formato.ts'
import ButtonLink from '../../../components/ui/ButtonLink.tsx'

interface OrdenesDeMantenimientoProps {
  equipoId: number
  estadoFisico: EstadoFisico
  ordenes: PaginaOrdenes
}

/**
 * Órdenes de mantenimiento del equipo, de la abierta más recientemente a la más
 * antigua, cada una enlazada a su detalle. Ofrece abrir una con el equipo ya
 * elegido si puede recibirla: disponible, o en mantenimiento sin orden abierta,
 * como uno devuelto con daños.
 */
export default function OrdenesDeMantenimiento({
  equipoId,
  estadoFisico,
  ordenes,
}: OrdenesDeMantenimientoProps) {
  const headingId = useId()
  const { datos, total } = ordenes
  const tieneAbierta = datos.some(({ estado }) => estado === 'abierta')
  const admiteOrden =
    estadoFisico === 'disponible' || (estadoFisico === 'en_mantenimiento' && !tieneAbierta)

  return (
    <section className="equipos-section" aria-labelledby={headingId}>
      <h2 id={headingId}>Órdenes de mantenimiento</h2>
      {datos.length === 0 ? (
        <p>Este equipo no tiene órdenes de mantenimiento.</p>
      ) : (
        <div
          className="equipos-table"
          role="region"
          aria-label="Tabla de órdenes de mantenimiento"
          tabIndex={0}
        >
          <table>
            <caption className="visually-hidden">Órdenes de mantenimiento</caption>
            <thead>
              <tr>
                <th scope="col">N.º</th>
                <th scope="col">Tipo</th>
                <th scope="col">Descripción</th>
                <th scope="col">Estado</th>
                <th scope="col">Apertura</th>
                <th scope="col">Cierre</th>
                <th scope="col" className="equipos-amount">
                  Coste
                </th>
              </tr>
            </thead>
            <tbody>
              {datos.map((orden) => (
                <tr key={orden.id}>
                  <td className="equipos-nowrap">
                    <Link to={`/mantenimiento/${orden.id}`}>{`n.º ${orden.id}`}</Link>
                  </td>
                  <td>{tipoLabels[orden.tipo]}</td>
                  <td className="equipos-wrap">{orden.descripcion}</td>
                  <td>{estadoOrdenLabels[orden.estado]}</td>
                  <td className="equipos-nowrap">{formatearDia(orden.fechaApertura)}</td>
                  <td className="equipos-nowrap">
                    {orden.fechaCierre ? formatearDia(orden.fechaCierre) : '—'}
                  </td>
                  <td className="equipos-amount equipos-nowrap">
                    {orden.costo ? formatearLempiras(orden.costo) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {total > datos.length ? (
        <p className="equipos-hint">{`Se muestran las ${datos.length} más recientes de ${total}.`}</p>
      ) : null}
      {admiteOrden ? (
        <div className="equipos-actions">
          <ButtonLink to={`/mantenimiento/nueva?equipo=${equipoId}`}>
            Abrir orden de mantenimiento
          </ButtonLink>
        </div>
      ) : null}
    </section>
  )
}
