import { estadosMostrados, type EstadoMostrado } from '@equitrak/shared'

/**
 * Porcentaje entero del inventario en cada estado, calculado con los totales de
 * la API. Se redondea por el mayor resto: cada estado recibe la parte entera de
 * su porcentaje, y los puntos que faltan para 100 van a los de mayor parte
 * decimal (a igual resto, en el orden de `estadosMostrados`). Así los
 * porcentajes suman 100. Sin equipos, todos son 0.
 */
export function porcentajesDelInventario(
  totales: Record<EstadoMostrado, number>,
): Record<EstadoMostrado, number> {
  const total = estadosMostrados.reduce((suma, estado) => suma + totales[estado], 0)
  const porcentajes = Object.fromEntries(estadosMostrados.map((estado) => [estado, 0])) as Record<
    EstadoMostrado,
    number
  >
  if (total === 0) return porcentajes

  const partes = estadosMostrados.map((estado) => {
    const exacto = (totales[estado] * 100) / total
    return { estado, entero: Math.floor(exacto), resto: exacto - Math.floor(exacto) }
  })
  for (const { estado, entero } of partes) porcentajes[estado] = entero

  const faltan = 100 - partes.reduce((suma, { entero }) => suma + entero, 0)
  const porResto = partes.toSorted((a, b) => b.resto - a.resto)
  for (const { estado } of porResto.slice(0, faltan)) porcentajes[estado] += 1

  return porcentajes
}
