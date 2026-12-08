import type { AnulacionDeFactura } from '@equitrak/shared'
import { useId } from 'react'
import { diaDelInstante } from './formato.ts'
import './anulacion.css'

/**
 * Aviso de una factura anulada, para todo el personal y también al imprimirla:
 * el motivo, el día y el admin que la anuló.
 */
export default function AvisoDeAnulacion({ anulacion }: { anulacion: AnulacionDeFactura }) {
  const headingId = useId()

  return (
    <section className="facturas-anulada" aria-labelledby={headingId}>
      <h2 id={headingId}>Factura anulada</h2>
      <p>
        La factura conserva su número y sus datos, pero no cuenta en los ingresos ni admite pagos.
      </p>
      <dl>
        <div>
          <dt>Motivo</dt>
          <dd>{anulacion.motivo}</dd>
        </div>
        <div>
          <dt>Anulada el</dt>
          <dd>{diaDelInstante(anulacion.fecha)}</dd>
        </div>
        <div>
          <dt>Anulada por</dt>
          <dd>{anulacion.anuladaPor}</dd>
        </div>
      </dl>
    </section>
  )
}
