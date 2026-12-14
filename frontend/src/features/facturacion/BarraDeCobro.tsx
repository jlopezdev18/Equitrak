import type { ResumenFactura } from '@equitrak/shared'
import { cobroDe } from './formato.ts'
import './cobro.css'

interface BarraDeCobroProps {
  factura: Pick<ResumenFactura, 'total' | 'saldo' | 'pagada'>
}

/**
 * Barra de avance del cobro: lo cobrado (el total menos el saldo) sobre el
 * total. Es un `meter` nativo, así que su valor se lee sin estilos en línea.
 */
export default function BarraDeCobro({ factura }: BarraDeCobroProps) {
  const { pagado } = cobroDe(factura)

  return (
    <meter
      className="facturas-barra-de-cobro"
      aria-label="Cobrado"
      min={0}
      max={factura.total}
      value={pagado}
      data-completa={factura.pagada || undefined}
    />
  )
}
