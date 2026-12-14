import { formatearLempiras, sumarImportes, type DetalleFactura } from '@equitrak/shared'
import { useId } from 'react'
import { formatearDia } from '../alquileres/formato.ts'
import { etiquetasDelMetodo } from './pago.ts'
import RegistrarPago from './RegistrarPago.tsx'
import './pagos.css'

interface PagosDeLaFacturaProps {
  factura: Pick<DetalleFactura, 'id' | 'total' | 'saldo' | 'pagada' | 'anulada' | 'pagos'>
}

/** Por qué la factura no admite más pagos, o null si los admite. */
function sinPagosNuevos({ anulada, pagada }: PagosDeLaFacturaProps['factura']): string | null {
  if (anulada) return 'Una factura anulada no admite pagos.'
  if (pagada) return 'La factura está pagada.'
  return null
}

/**
 * Sección «Pagos» del detalle: el total, lo pagado y el saldo pendiente, cada
 * pago registrado y, mientras quede saldo en una factura vigente, el formulario
 * para registrar otro. El pago registrado lo confirma un aviso del layout, que
 * se ve aunque el formulario desaparezca al quedar pagada la factura.
 */
export default function PagosDeLaFactura({ factura }: PagosDeLaFacturaProps) {
  const headingId = useId()
  const { pagos } = factura
  const pagado = sumarImportes(pagos.map(({ monto }) => monto))
  const motivo = sinPagosNuevos(factura)

  return (
    <section className="facturas-section facturas-pagos" aria-labelledby={headingId}>
      <h2 id={headingId}>Pagos</h2>
      <dl className="facturas-pagos-resumen">
        <div>
          <dt>Total</dt>
          <dd>{formatearLempiras(factura.total)}</dd>
        </div>
        <div>
          <dt>Pagado</dt>
          <dd>{formatearLempiras(pagado)}</dd>
        </div>
        <div className="facturas-pagos-saldo">
          <dt>Saldo pendiente</dt>
          <dd>{formatearLempiras(factura.saldo)}</dd>
        </div>
      </dl>
      {pagos.length > 0 ? (
        <div className="facturas-table" role="region" aria-label="Tabla de pagos" tabIndex={0}>
          <table aria-labelledby={headingId}>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Método</th>
                <th scope="col">Registrado por</th>
                <th scope="col" className="facturas-number">
                  Monto
                </th>
              </tr>
            </thead>
            <tbody>
              {pagos.map((pago) => (
                <tr key={pago.id}>
                  <td className="facturas-nowrap">{formatearDia(pago.fecha)}</td>
                  <td>{etiquetasDelMetodo[pago.metodo]}</td>
                  <td>{pago.registradoPor}</td>
                  <td className="facturas-number">{formatearLempiras(pago.monto)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="facturas-hint">Aún no hay pagos.</p>
      )}
      {motivo ? (
        <p className="facturas-hint">{motivo}</p>
      ) : (
        // Cada pago nuevo cambia la clave: el formulario vuelve a empezar vacío.
        <RegistrarPago key={pagos.length} facturaId={factura.id} saldo={factura.saldo} />
      )}
    </section>
  )
}
