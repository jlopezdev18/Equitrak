import { formatearLempiras, porcentajeDeTasa } from '@equitrak/shared'
import { useId } from 'react'
import { Link, useLoaderData } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'
import { useCurrentAccount } from '../auth/session.ts'
import AnularFactura from './AnularFactura.tsx'
import AvisoDeAnulacion from './AvisoDeAnulacion.tsx'
import EstadoDeLaFactura from './EstadoDeLaFactura.tsx'
import type { facturaLoader } from './loaders.ts'
import PagosDeLaFactura from './PagosDeLaFactura.tsx'
import Button from '../../components/ui/Button.tsx'
import PageHeader from '../../components/ui/PageHeader.tsx'

/**
 * Detalle de una factura y su versión imprimible: al imprimir, la hoja de
 * estilos oculta la navegación, las migas de pan y los controles y deja solo el
 * comprobante con sus pagos y su saldo.
 */
export default function FacturaDetallePage() {
  const factura = useLoaderData<typeof facturaLoader>()
  const isAdmin = useCurrentAccount().rol === 'admin'
  const detalleId = useId()
  const titulo = `Factura ${factura.numero}`

  return (
    <div className="facturas facturas-comprobante">
      <title>{`${titulo} — Equitrak`}</title>
      <PageHeader
        title={titulo}
        description="Equitrak · Alquiler de maquinaria"
        breadcrumbs={[{ label: 'Facturas', to: '/facturas' }, { label: titulo }]}
      >
        <Button type="button" onClick={() => window.print()}>
          Imprimir
        </Button>
      </PageHeader>
      <dl className="facturas-details">
        <div>
          <dt>Cliente</dt>
          <dd>{factura.cliente}</dd>
        </div>
        <div>
          <dt>Documento</dt>
          <dd>{factura.documentoCliente}</dd>
        </div>
        <div>
          <dt>Dirección</dt>
          <dd>{factura.direccionCliente}</dd>
        </div>
        <div>
          <dt>Fecha de emisión</dt>
          <dd>{formatearDia(factura.fechaEmision)}</dd>
        </div>
        <div>
          <dt>Alquiler</dt>
          <dd>
            <Link to={`/alquileres/${factura.alquilerId}`}>{`n.º ${factura.alquilerId}`}</Link>
          </dd>
        </div>
        <div>
          <dt>Emitida por</dt>
          <dd>{factura.emitidaPor}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>
            <EstadoDeLaFactura factura={factura} />
          </dd>
        </div>
      </dl>
      {factura.anulacion ? <AvisoDeAnulacion anulacion={factura.anulacion} /> : null}
      <h2 id={detalleId}>Detalle de la factura</h2>
      <div className="facturas-table" role="region" aria-labelledby={detalleId} tabIndex={0}>
        <table aria-labelledby={detalleId}>
          <thead>
            <tr>
              <th scope="col">Equipo</th>
              <th scope="col" className="facturas-number">
                Días
              </th>
              <th scope="col" className="facturas-number">
                Tarifa diaria
              </th>
              <th scope="col" className="facturas-number">
                Cargo por retraso
              </th>
              <th scope="col" className="facturas-number">
                Importe
              </th>
            </tr>
          </thead>
          <tbody>
            {factura.lineas.map((linea) => (
              <tr key={linea.id}>
                <td>{linea.descripcion}</td>
                <td className="facturas-number">{linea.dias}</td>
                <td className="facturas-number">{formatearLempiras(linea.tarifaDiaria)}</td>
                <td className="facturas-number">{formatearLempiras(linea.cargoPorRetraso)}</td>
                <td className="facturas-number">{formatearLempiras(linea.importe)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={4}>
                Subtotal
              </th>
              <td className="facturas-number">{formatearLempiras(factura.subtotal)}</td>
            </tr>
            <tr>
              <th scope="row" colSpan={4}>
                {`ISV (${porcentajeDeTasa(factura.tasaIsv)} %)`}
              </th>
              <td className="facturas-number">{formatearLempiras(factura.isv)}</td>
            </tr>
            <tr className="facturas-total">
              <th scope="row" colSpan={4}>
                Total
              </th>
              <td className="facturas-number">{formatearLempiras(factura.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="facturas-hint">
        Comprobante interno: no es una factura fiscal del SAR. Cada línea cobra sus días de alquiler
        por la tarifa diaria más el cargo por retraso.
      </p>
      {isAdmin ? (
        <AnularFactura facturaId={factura.id} numero={factura.numero} anulada={factura.anulada} />
      ) : null}
      <PagosDeLaFactura factura={factura} />
    </div>
  )
}
