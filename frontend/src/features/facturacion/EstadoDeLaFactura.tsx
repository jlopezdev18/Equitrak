import type { ResumenFactura } from '@equitrak/shared'
import { claveDelEstado, estadoDeLaFactura } from './formato.ts'

interface EstadoDeLaFacturaProps {
  factura: Pick<ResumenFactura, 'anulada' | 'pagada'>
}

/** Insignia con el estado de la factura: «Vigente», «Pagada» o «Anulada». */
export default function EstadoDeLaFactura({ factura }: EstadoDeLaFacturaProps) {
  return (
    <span className="facturas-badge" data-estado={claveDelEstado(factura)}>
      {estadoDeLaFactura(factura)}
    </span>
  )
}
