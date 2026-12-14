/** Palabras que no cuentan para las iniciales: «Mezcladora de concreto» → «MC». */
const conectores = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'en', 'con', 'para'])

/** Una palabra con significado: empieza por una letra y no es un conector. */
function significa(palabra: string): boolean {
  return /^\p{L}/u.test(palabra) && !conectores.has(palabra.toLowerCase())
}

/**
 * Iniciales para la marca de una fila o una tarjeta: la primera letra de las dos
 * primeras palabras con significado, o las dos primeras letras si solo hay una.
 * Las palabras cortas, como unidades («kW»), cuentan solo si no hay otras.
 */
export function iniciales(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(significa)
  const largas = palabras.filter((palabra) => palabra.length > 2)
  const [primera = '', segunda] = largas.length > 0 ? largas : palabras
  const letras = segunda ? `${primera.charAt(0)}${segunda.charAt(0)}` : primera.slice(0, 2)
  return letras.toLocaleUpperCase('es')
}
