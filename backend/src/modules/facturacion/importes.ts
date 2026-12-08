import { diasDeAlquiler, importeDeLinea, impuestoSobre, sumarImportes } from '@equitrak/shared'

/** Lo que hace falta de una línea devuelta para cobrarla. */
export interface LineaAFacturar {
  /** Primer y último día del alquiler de la línea, `AAAA-MM-DD`. */
  fechaInicio: string
  fechaFin: string
  /** Copia de la tarifa del equipo al reservar, en lempiras. */
  tarifaDiaria: string
  /** Cargo fijado al devolver la línea, en lempiras. */
  cargoPorRetraso: string
}

/** Línea cobrada: sus días de alquiler y su importe, días × tarifa diaria + cargo por retraso. */
export type LineaCobrada<L extends LineaAFacturar> = L & { dias: number; importe: string }

export interface ImportesDeFactura<L extends LineaAFacturar> {
  lineas: LineaCobrada<L>[]
  subtotal: string
  isv: string
  total: string
}

/**
 * Importes de la factura de un alquiler (ADR 0012 y 0013), en lempiras con 2
 * decimales. Cada línea se cobra por sus días de alquiler, de la fecha de inicio
 * a la de fin ambas incluidas, más su cargo por retraso. El subtotal suma las
 * líneas, el ISV aplica `tasaIsv` sobre el subtotal y el total es su suma, así
 * que siempre cuadra. Conserva los demás datos de cada línea.
 */
export function importesDeFactura<L extends LineaAFacturar>(
  lineasAFacturar: readonly L[],
  tasaIsv: string,
): ImportesDeFactura<L> {
  const lineas = lineasAFacturar.map((linea) => {
    const dias = diasDeAlquiler(linea.fechaInicio, linea.fechaFin)
    const importe = sumarImportes([importeDeLinea(linea.tarifaDiaria, dias), linea.cargoPorRetraso])
    return { ...linea, dias, importe }
  })
  const subtotal = sumarImportes(lineas.map(({ importe }) => importe))
  const isv = impuestoSobre(subtotal, tasaIsv)
  return { lineas, subtotal, isv, total: sumarImportes([subtotal, isv]) }
}
