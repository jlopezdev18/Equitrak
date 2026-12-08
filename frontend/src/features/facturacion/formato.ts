import {
  filtrosDePago,
  porcentajeDeTasa,
  type FiltroDePago,
  type ResumenFactura,
  type TasaIsvVigente,
} from '@equitrak/shared'
import { formatearDia } from '../alquileres/formato.ts'

/** Estado que se muestra: anulada, pagada (saldo 0) o vigente con saldo pendiente. */
export type ClaveDelEstado = 'vigente' | 'pagada' | 'anulada'

const etiquetasDelEstado: Record<ClaveDelEstado, string> = {
  vigente: 'Vigente',
  pagada: 'Pagada',
  anulada: 'Anulada',
}

/** Clave del estado de la factura; la anulación pesa más que el pago. */
export function claveDelEstado({
  anulada,
  pagada,
}: Pick<ResumenFactura, 'anulada' | 'pagada'>): ClaveDelEstado {
  if (anulada) return 'anulada'
  return pagada ? 'pagada' : 'vigente'
}

/** Estado de la factura como se muestra al personal. */
export function estadoDeLaFactura(factura: Pick<ResumenFactura, 'anulada' | 'pagada'>): string {
  return etiquetasDelEstado[claveDelEstado(factura)]
}

/** Opciones del filtro de la lista por pago. */
export const etiquetasDelFiltroDePago: Record<FiltroDePago, string> = {
  pagada: 'Pagadas',
  pendiente: 'Con saldo pendiente',
}

/** El filtro de pago de la URL, o null si no hay uno válido. */
export function filtroDePagoDe(valor: string | null | undefined): FiltroDePago | null {
  return filtrosDePago.find((filtro) => filtro === valor?.trim()) ?? null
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
