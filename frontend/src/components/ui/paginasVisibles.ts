/** Un número de página, o el hueco («…») entre dos números que no son seguidos. */
export type PaginaVisible = number | 'hueco'

/**
 * Páginas que enseña la paginación: la primera, la última, la actual y sus
 * vecinas. En los extremos se ven tres seguidas (1 2 3 … 7). Un hueco de una
 * sola página se sustituye por esa página.
 */
export function paginasVisibles(actual: number, total: number): PaginaVisible[] {
  const visibles = new Set([1, total, actual - 1, actual, actual + 1])
  if (actual <= 2) visibles.add(3)
  if (actual >= total - 1) visibles.add(total - 2)
  const paginas = [...visibles]
    .filter((pagina) => pagina >= 1 && pagina <= total)
    .toSorted((a, b) => a - b)

  const resultado: PaginaVisible[] = []
  let anterior = 0
  for (const pagina of paginas) {
    if (pagina - anterior === 2) resultado.push(anterior + 1)
    else if (pagina - anterior > 2) resultado.push('hueco')
    resultado.push(pagina)
    anterior = pagina
  }
  return resultado
}
