import { formatearLempiras, type LineaDeAlquiler } from '@equitrak/shared'
import { CalendarRange } from 'lucide-react'
import { useId } from 'react'
import { Link, useLoaderData } from 'react-router'
import { formatDate } from '../clientes/format.ts'
import Badge from '../../components/ui/Badge.tsx'
import Breadcrumbs from '../../components/ui/Breadcrumbs.tsx'
import Card from '../../components/ui/Card.tsx'
import SummaryHeader, { SummaryFact } from '../../components/ui/SummaryHeader.tsx'
import CancelarReserva from './CancelarReserva.tsx'
import Devoluciones from './Devoluciones.tsx'
import Entregas from './Entregas.tsx'
import EstadoDelAlquiler from './EstadoDelAlquiler.tsx'
import { estadoLineaLabels, formatearAtraso, formatearDia } from './formato.ts'
import type { alquilerLoader } from './loaders.ts'

/**
 * «Del 10 dic 2026 al 12 dic 2026»: del primer día de sus líneas al último, o
 * null sin líneas. Los días `AAAA-MM-DD` se comparan como texto.
 */
function periodo([primera, ...resto]: readonly LineaDeAlquiler[]): string | null {
  if (!primera) return null
  let inicio = primera.fechaInicio
  let fin = primera.fechaFin
  for (const { fechaInicio, fechaFin } of resto) {
    if (fechaInicio < inicio) inicio = fechaInicio
    if (fechaFin > fin) fin = fechaFin
  }
  return `Del ${formatearDia(inicio)} al ${formatearDia(fin)}`
}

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
  const fechas = periodo(lineas)

  return (
    <div className="alquileres">
      <title>{`${titulo} — Equitrak`}</title>
      <Breadcrumbs items={[{ label: 'Alquileres', to: '/alquileres' }, { label: titulo }]} />
      <SummaryHeader
        title={titulo}
        icon={<CalendarRange />}
        status={<EstadoDelAlquiler estado={estado} vencido={vencido} />}
        subtitle={`Registrado el ${formatDate(creadoEn)} por ${registradoPor}`}
      >
        <SummaryFact label="Cliente">
          <Link to={`/clientes/${clienteId}`}>{cliente}</Link>
        </SummaryFact>
        <SummaryFact label="Obra">{obra}</SummaryFact>
        {fechas ? <SummaryFact label="Período">{fechas}</SummaryFact> : null}
        {factura ? (
          <SummaryFact label="Factura">
            <Link to={`/facturas/${factura.id}`}>{factura.numero}</Link>
          </SummaryFact>
        ) : null}
      </SummaryHeader>
      <Card className="alquileres-card" aria-labelledby={lineasId}>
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
      </Card>
      {estado === 'cancelado' ? null : <Entregas alquilerId={id} lineas={lineas} />}
      {/* Sigue en un alquiler devuelto, para que se anuncie el aviso de la última devolución. */}
      {estado === 'entregado' || estado === 'devuelto' ? (
        <Devoluciones alquilerId={id} lineas={lineas} />
      ) : null}
      <CancelarReserva alquilerId={id} estado={estado} numeroDeLineas={lineas.length} />
    </div>
  )
}
