/** Tramos del eje: cinco marcas, de 0 al tope, siempre a la misma distancia. */
const TRAMOS = 4

/** Pasos redondos de un eje, por cada potencia de 10. */
const PASOS = [1, 2, 2.5, 5, 10] as const

const formatoCifra = new Intl.NumberFormat('es-HN', { maximumFractionDigits: 2 })

export interface MarcaDelEje {
  valor: number
  /** La cifra como se lee junto a la línea de guía: «L 5,000», «L 10 k» o «L 1.5 M». */
  texto: string
}

/** El paso redondo más pequeño que reparte `maximo` en los tramos del eje. */
function pasoRedondo(maximo: number): number {
  if (maximo <= 0) return 1
  const minimo = maximo / TRAMOS
  const potencia = 10 ** Math.floor(Math.log10(minimo))
  const paso = PASOS.find((candidato) => candidato * potencia >= minimo) ?? 10
  // Quita el error de coma flotante de pasos como 2.5 × 0.1.
  return Number((paso * potencia).toPrecision(12))
}

/**
 * Marcas del eje de un importe en lempiras, de 0 a un tope redondo que llega a
 * `maximo`. Por debajo de 10,000 las cifras van completas; si el eje llega a
 * 10,000 o al millón, todas se abrevian igual (`k` o `M`).
 */
export function marcasDelEje(maximo: number): MarcaDelEje[] {
  const paso = pasoRedondo(maximo)
  const tope = paso * TRAMOS
  const [divisor, sufijo] =
    tope >= 1_000_000 ? [1_000_000, ' M'] : tope >= 10_000 ? [1000, ' k'] : [1, '']
  return Array.from({ length: TRAMOS + 1 }, (_, indice) => {
    const valor = paso * indice
    const cifra = valor === 0 ? '0' : `${formatoCifra.format(valor / divisor)}${sufijo}`
    return { valor, texto: `L ${cifra}` }
  })
}
