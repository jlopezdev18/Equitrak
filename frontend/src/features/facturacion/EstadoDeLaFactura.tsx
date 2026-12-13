import type { ResumenFactura } from '@equitrak/shared'
import Badge, { type BadgeTone } from '../../components/ui/Badge.tsx'
import { claveDelEstado, estadoDeLaFactura } from './formato.ts'

const tonos: Record<ReturnType<typeof claveDelEstado>, BadgeTone> = {
  vigente: 'warning',
  pagada: 'success',
  anulada: 'danger',
}

interface EstadoDeLaFacturaProps {
  factura: Pick<ResumenFactura, 'anulada' | 'pagada'>
}

/** Insignia con el estado de la factura: «Vigente», «Pagada» o «Anulada». */
export default function EstadoDeLaFactura({ factura }: EstadoDeLaFacturaProps) {
  return <Badge tone={tonos[claveDelEstado(factura)]}>{estadoDeLaFactura(factura)}</Badge>
}
