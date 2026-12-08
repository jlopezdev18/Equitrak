import { porcentajeDeTasa, type ResumenFactura, type TasaIsvVigente } from '@equitrak/shared'
import { formatearDia } from '../alquileres/formato.ts'

/** Estado de la factura como se muestra al personal. */
export function estadoDeLaFactura({ anulada }: Pick<ResumenFactura, 'anulada'>): string {
  return anulada ? 'Anulada' : 'Vigente'
}

/** «1 factura» o «3 facturas». */
export function contarFacturas(total: number): string {
  return total === 1 ? '1 factura' : `${total} facturas`
}

/** Día de un instante ISO en Tegucigalpa, como «7 dic 2026». */
export function diaDelInstante(instante: string): string {
  return formatearDia(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Tegucigalpa' }).format(
      new Date(instante),
    ),
  )
}

/** «Tasa vigente: 15 %, la tasa por defecto.» o «Tasa vigente: 18 %, fijada por Luis Mejía el 7 dic 2026.» */
export function describirTasaVigente({
  tasa,
  registradaEn,
  registradaPor,
}: TasaIsvVigente): string {
  const porcentaje = `${porcentajeDeTasa(tasa)} %`
  if (!registradaEn) return `Tasa vigente: ${porcentaje}, la tasa por defecto.`
  return `Tasa vigente: ${porcentaje}, fijada por ${registradaPor} el ${diaDelInstante(registradaEn)}.`
}
