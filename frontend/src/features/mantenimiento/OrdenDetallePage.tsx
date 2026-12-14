import { formatearLempiras } from '@equitrak/shared'
import { useId } from 'react'
import { Link, useFetcher, useLoaderData } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'
import type { ClientActionResult } from '../clientes/types.ts'
import Badge from '../../components/ui/Badge.tsx'
import PageHeader from '../../components/ui/PageHeader.tsx'
import CierreForm from './CierreForm.tsx'
import { equipoDeLaOrden, estadoOrdenLabels, tipoLabels } from './formato.ts'
import type { ordenLoader } from './loaders.ts'
import ReservasAfectadas from './ReservasAfectadas.tsx'

/**
 * Detalle de una orden de mantenimiento. Mientras está abierta, avisa de las
 * reservas próximas de su equipo y ofrece cerrarla con su coste final. El
 * fetcher del cierre y su región viva son de la página, así que el aviso se
 * anuncia aunque el formulario desaparezca al recargar la orden cerrada.
 */
export default function OrdenDetallePage() {
  const orden = useLoaderData<typeof ordenLoader>()
  const fetcher = useFetcher<ClientActionResult>()
  const cierreId = useId()
  const titulo = `Orden de mantenimiento n.º ${orden.id}`
  const abierta = orden.estado === 'abierta'

  return (
    <div className="mantenimiento">
      <title>{`${titulo} — Equitrak`}</title>
      <PageHeader
        title={titulo}
        breadcrumbs={[{ label: 'Mantenimiento', to: '/mantenimiento' }, { label: titulo }]}
      />
      <dl className="mantenimiento-details">
        <div>
          <dt>Equipo</dt>
          <dd>
            <Link to={`/equipos/${orden.equipoId}`}>{equipoDeLaOrden(orden)}</Link>
          </dd>
        </div>
        <div>
          <dt>Tipo</dt>
          <dd>{tipoLabels[orden.tipo]}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>
            <Badge tone={orden.estado === 'abierta' ? 'warning' : 'success'}>
              {estadoOrdenLabels[orden.estado]}
            </Badge>
          </dd>
        </div>
        <div>
          <dt>Abierta el</dt>
          <dd>{formatearDia(orden.fechaApertura)}</dd>
        </div>
        <div>
          <dt>Abierta por</dt>
          <dd>{orden.abiertaPor}</dd>
        </div>
        {orden.fechaCierre ? (
          <>
            <div>
              <dt>Cerrada el</dt>
              <dd>{formatearDia(orden.fechaCierre)}</dd>
            </div>
            <div>
              <dt>Cerrada por</dt>
              <dd>{orden.cerradaPor}</dd>
            </div>
          </>
        ) : null}
        {orden.costo ? (
          <div>
            <dt>{abierta ? 'Coste anotado' : 'Coste final'}</dt>
            <dd className="mantenimiento-amount">{formatearLempiras(orden.costo)}</dd>
          </div>
        ) : null}
        <div className="mantenimiento-details-wide">
          <dt>Descripción</dt>
          <dd>{orden.descripcion}</dd>
        </div>
      </dl>
      {abierta && orden.reservasAfectadas.length > 0 ? (
        <ReservasAfectadas reservas={orden.reservasAfectadas} />
      ) : null}
      {abierta ? (
        <section className="mantenimiento-section" aria-labelledby={cierreId}>
          <h2 id={cierreId}>Cerrar orden</h2>
          <CierreForm fetcher={fetcher} labelledBy={cierreId} />
        </section>
      ) : null}
      <p className="mantenimiento-status" role="status">
        {fetcher.data?.type === 'success' ? fetcher.data.message : null}
      </p>
    </div>
  )
}
