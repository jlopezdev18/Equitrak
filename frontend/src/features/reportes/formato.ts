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
