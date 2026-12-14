import { formatearLempiras } from '@equitrak/shared'
import { useId } from 'react'
import { Link, useLoaderData } from 'react-router'
import { formatDate } from '../clientes/format.ts'
import Badge from '../../components/ui/Badge.tsx'
import PageHeader from '../../components/ui/PageHeader.tsx'
import CancelarReserva from './CancelarReserva.tsx'
import Devoluciones from './Devoluciones.tsx'
import Entregas from './Entregas.tsx'
import EstadoDelAlquiler from './EstadoDelAlquiler.tsx'
import { estadoLineaLabels, formatearAtraso, formatearDia } from './formato.ts'
import type { alquilerLoader } from './loaders.ts'

export default function AlquilerDetallePage() {
  const {
    id,
    clienteId,
    cliente,
    obra,
    estado,
    vencido,
    registradoPor,
    creadoEn,
    lineas,
    total,
    factura,
  } = useLoaderData<typeof alquilerLoader>()
  const lineasId = useId()
  const titulo = `Alquiler n.º ${id}`

  return (
    <div className="alquileres">
      <title>{`${titulo} — Equitrak`}</title>
      <PageHeader
        title={titulo}
        breadcrumbs={[{ label: 'Alquileres', to: '/alquileres' }, { label: titulo }]}
      />
      <dl className="alquileres-details">
        <div>
          <dt>Cliente</dt>
          <dd>
            <Link to={`/clientes/${clienteId}`}>{cliente}</Link>
          </dd>
        </div>
        <div>
          <dt>Obra</dt>
          <dd>{obra}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>
            <EstadoDelAlquiler estado={estado} vencido={vencido} />
          </dd>
        </div>
        <div>
          <dt>Registrado por</dt>
          <dd>{registradoPor}</dd>
        </div>
        <div>
          <dt>Registrado el</dt>
          <dd>{formatDate(creadoEn)}</dd>
        </div>
        {factura ? (
          <div>
            <dt>Factura</dt>
            <dd>
              <Link to={`/facturas/${factura.id}`}>{factura.numero}</Link>
            </dd>
          </div>
        ) : null}
      </dl>
      <h2 id={lineasId}>Líneas del alquiler</h2>
      <div className="alquileres-table">
        <table aria-labelledby={lineasId}>
          <thead>
            <tr>
              <th scope="col">Equipo</th>
              <th scope="col">Desde</th>
              <th scope="col">Hasta</th>
              <th scope="col">Días</th>
              <th scope="col">Tarifa diaria</th>
              <th scope="col">Importe</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            {lineas.map((linea) => (
              <tr key={linea.id}>
                <td>
                  <Link to={`/equipos/${linea.equipoId}`}>
                    {`${linea.codigoInterno} · ${linea.equipo}`}
                  </Link>
                </td>
                <td className="alquileres-nowrap">{formatearDia(linea.fechaInicio)}</td>
                <td className="alquileres-nowrap">{formatearDia(linea.fechaFin)}</td>
                <td className="alquileres-number">{linea.dias}</td>
                <td className="alquileres-number">{formatearLempiras(linea.tarifaDiaria)}</td>
                <td className="alquileres-number">{formatearLempiras(linea.importe)}</td>
                <td>
                  <span className="alquileres-estado">
                    {estadoLineaLabels[linea.estado]}
                    {linea.diasDeAtraso > 0 ? (
                      <Badge tone="danger">{formatearAtraso(linea.diasDeAtraso)}</Badge>
                    ) : null}
                    {linea.cargoPorRetraso && linea.cargoPorRetraso !== '0.00' ? (
                      <span className="alquileres-cargo">
                        {`Cargo por retraso: ${formatearLempiras(linea.cargoPorRetraso)}`}
                      </span>
                    ) : null}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={5}>
                Total estimado
              </th>
              <td className="alquileres-number">{formatearLempiras(total)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      {estado === 'cancelado' ? null : <Entregas alquilerId={id} lineas={lineas} />}
      {/* Sigue en un alquiler devuelto, para que se anuncie el aviso de la última devolución. */}
      {estado === 'entregado' || estado === 'devuelto' ? (
        <Devoluciones alquilerId={id} lineas={lineas} />
      ) : null}
      <CancelarReserva alquilerId={id} estado={estado} numeroDeLineas={lineas.length} />
    </div>
  )
}
