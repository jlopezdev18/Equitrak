import type { AgrupacionUtilizacion } from '@equitrak/shared'

const formatoPorcentaje = new Intl.NumberFormat('es-HN', { maximumFractionDigits: 1 })

/** Utilización como «50 %» o «33.3 %». */
export function formatearPorcentaje(utilizacion: number): string {
  return `${formatoPorcentaje.format(utilizacion)} %`
}

/** Nombre de cada agrupación, como se ofrece en el formulario. */
export const agrupacionLabels: Record<AgrupacionUtilizacion, string> = {
  equipo: 'Equipo',
  categoria: 'Categoría',
}

/** «1 equipo», «3 equipos», «1 categoría» o «2 categorías». */
export function contarFilas(total: number, agrupar: AgrupacionUtilizacion): string {
  const [singular, plural] =
    agrupar === 'equipo' ? ['equipo', 'equipos'] : ['categoría', 'categorías']
  return `${total} ${total === 1 ? singular : plural}`
}

// Un mes `AAAA-MM` no tiene día ni hora: se formatea en UTC para que no cambie al convertirlo.
const formatoMes = new Intl.DateTimeFormat('es-HN', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** Mes como «noviembre de 2026». */
export function formatearMes(mes: string): string {
  return formatoMes.format(new Date(`${mes}-01T00:00:00Z`))
}

const formatoMesCorto = new Intl.DateTimeFormat('es-HN', { month: 'short', timeZone: 'UTC' })

/** Mes abreviado, sin el año, como «nov» o «sept». */
export function formatearMesCorto(mes: string): string {
  return formatoMesCorto.format(new Date(`${mes}-01T00:00:00Z`))
}

/** «1 factura vigente» o «2 facturas vigentes», según la cantidad. */
export function contar(total: number, singular: string, plural: string): string {
  return `${total} ${total === 1 ? singular : plural}`
}
