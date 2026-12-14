import {
  filtrosDePago,
  formatearLempiras,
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

/** Pestañas del filtro de la lista por pago. */
export const etiquetasDelFiltroDePago: Record<FiltroDePago, string> = {
  pagada: 'Pagadas',
  pendiente: 'Pendientes',
}

/** El filtro de pago de la URL, o null si no hay uno válido. */
export function filtroDePagoDe(valor: string | null | undefined): FiltroDePago | null {
  return filtrosDePago.find((filtro) => filtro === valor?.trim()) ?? null
}

/** Centavos de un importe con 2 decimales, sin perder precisión: `"1500.5"` → 150050. */
function aCentavos(importe: string): number {
  const [enteros, decimales = ''] = importe.split('.')
  return Number(enteros) * 100 + Number(decimales.padEnd(2, '0').slice(0, 2))
}

/** Importe con 2 decimales a partir de sus centavos: 150050 → `"1500.50"`. */
function desdeCentavos(centavos: number): string {
  return `${Math.trunc(centavos / 100)}.${String(centavos % 100).padStart(2, '0')}`
}

/** Lo cobrado de una factura y su porcentaje del total (0 a 100, sin redondear). */
export interface Cobro {
  pagado: string
  porcentaje: number
}

/** Lo cobrado de una factura: el total menos el saldo pendiente. */
export function cobroDe({ total, saldo }: Pick<ResumenFactura, 'total' | 'saldo'>): Cobro {
  const totalEnCentavos = aCentavos(total)
  const pagado = totalEnCentavos - aCentavos(saldo)
  return {
    pagado: desdeCentavos(pagado),
    porcentaje: totalEnCentavos === 0 ? 100 : (pagado * 100) / totalEnCentavos,
  }
}

/**
 * Cobro de la factura en una frase: «No se cobra» si está anulada, «Pagada
 * completa», «Saldo L 8,050.00» si no tiene pagos o «Saldo L 4,000.00 · 65 %
 * cobrado». El porcentaje se trunca: no llega a 100 % mientras quede saldo, ni
 * baja de 1 % si ya hay un pago.
 */
export function describirCobro(
  factura: Pick<ResumenFactura, 'total' | 'saldo' | 'anulada' | 'pagada'>,
): string {
  if (factura.anulada) return 'No se cobra'
  if (factura.pagada) return 'Pagada completa'
  const saldo = `Saldo ${formatearLempiras(factura.saldo)}`
  const { porcentaje } = cobroDe(factura)
  if (porcentaje === 0) return saldo
  return `${saldo} · ${Math.max(1, Math.floor(porcentaje))} % cobrado`
}

/** Importe con separador de miles y sin el símbolo, como se escribe en un campo: `"4,000.00"`. */
export function formatearMonto(importe: string): string {
  return formatearLempiras(importe).replace(/^L\s/, '')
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
