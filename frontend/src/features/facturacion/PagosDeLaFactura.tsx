import { formatearLempiras, type DetalleFactura, type MetodoPago } from '@equitrak/shared'
import { ArrowLeftRight, Banknote, type LucideIcon } from 'lucide-react'
import { useId } from 'react'
import { useFetcher } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'
import type { ClientActionResult } from '../clientes/types.ts'
import BarraDeCobro from './BarraDeCobro.tsx'
import { cobroDe } from './formato.ts'
import { etiquetasDelMetodo } from './pago.ts'
import RegistrarPago from './RegistrarPago.tsx'
import './pagos.css'

interface PagosDeLaFacturaProps {
  factura: Pick<DetalleFactura, 'id' | 'total' | 'saldo' | 'pagada' | 'anulada' | 'pagos'>
}

/** Icono de cada método de pago en la lista. */
const iconosDelMetodo: Record<MetodoPago, LucideIcon> = {
  efectivo: Banknote,
  transferencia: ArrowLeftRight,
}

/** Por qué la factura no admite más pagos, o null si los admite. */
function sinPagosNuevos({ anulada, pagada }: PagosDeLaFacturaProps['factura']): string | null {
  if (anulada) return 'Una factura anulada no admite pagos.'
  if (pagada) return 'La factura está pagada.'
  return null
}

/**
 * Columna de cobro del detalle. El panel «Cobro» muestra el total, lo pagado
 * (el total menos el saldo) con su barra y el saldo pendiente y, mientras quede
 * saldo en una factura vigente, el formulario para registrar un pago. Debajo, la
 * lista de pagos. El panel tiene el fetcher y la región viva, así que el aviso
 * se anuncia aunque el formulario desaparezca al quedar pagada la factura.
 */
export default function PagosDeLaFactura({ factura }: PagosDeLaFacturaProps) {
  const fetcher = useFetcher<ClientActionResult>()
  const cobroId = useId()
  const pagosId = useId()
  const { pagos } = factura
  const { pagado } = cobroDe(factura)
  const motivo = sinPagosNuevos(factura)

  return (
    <div className="facturas-cobro-columna">
      <section className="facturas-cobro-panel" aria-labelledby={cobroId}>
        <div className="facturas-tarjeta">
          <h2 id={cobroId}>Cobro</h2>
          <dl className="facturas-cobro-resumen">
            <div>
              <dt>Total</dt>
              <dd>{formatearLempiras(factura.total)}</dd>
            </div>
            <div className="facturas-cobro-pagado">
              <dt>Pagado</dt>
              <dd>{formatearLempiras(pagado)}</dd>
            </div>
          </dl>
          {factura.anulada ? null : <BarraDeCobro factura={factura} />}
          <dl className="facturas-cobro-resumen facturas-cobro-saldo">
            <div>
              <dt>Saldo pendiente</dt>
              <dd>{formatearLempiras(factura.saldo)}</dd>
            </div>
          </dl>
          {motivo ? <p className="facturas-cobro-motivo">{motivo}</p> : null}
        </div>
        {motivo ? null : (
          // Cada pago nuevo cambia la clave: el formulario vuelve a empezar vacío.
          <RegistrarPago
            key={pagos.length}
            fetcher={fetcher}
            facturaId={factura.id}
            saldo={factura.saldo}
          />
        )}
        <p className="facturas-status" role="status">
          {fetcher.data?.type === 'success' ? fetcher.data.message : null}
        </p>
      </section>
      <section className="facturas-tarjeta facturas-pagos" aria-labelledby={pagosId}>
        <h2 id={pagosId}>Pagos</h2>
        {pagos.length > 0 ? (
          <ul className="facturas-pagos-lista" aria-labelledby={pagosId}>
            {pagos.map((pago) => {
              const Icono = iconosDelMetodo[pago.metodo]
              return (
                <li key={pago.id} className="facturas-pago">
                  <span className="facturas-pago-icono" data-metodo={pago.metodo}>
                    <Icono aria-hidden="true" />
                  </span>
                  <span className="facturas-pago-texto">
                    <span className="facturas-pago-metodo">{etiquetasDelMetodo[pago.metodo]}</span>
                    <span className="facturas-pago-detalle">
                      {`${formatearDia(pago.fecha)} · ${pago.registradoPor}`}
                    </span>
                  </span>
                  <span className="facturas-pago-monto">{formatearLempiras(pago.monto)}</span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="facturas-pagos-vacio">Aún no hay pagos.</p>
        )}
      </section>
    </div>
  )
}
