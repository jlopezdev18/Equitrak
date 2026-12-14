import { hoyEnTegucigalpa, type ConsultaPorMeses } from '@equitrak/shared'

/** El mes de `hoy` (`AAAA-MM-DD`) desplazado `n` meses, como `AAAA-MM`. */
function mesDesplazado(hoy: string, n: number): string {
  const [anio, mes] = hoy.split('-').map(Number)
  return new Date(Date.UTC(anio, mes - 1 + n, 1)).toISOString().slice(0, 7)
}

/** Los últimos `n` meses, el actual incluido. */
export function ultimosMeses(n: number, hoy: string = hoyEnTegucigalpa()): ConsultaPorMeses {
  return { desde: mesDesplazado(hoy, 1 - n), hasta: hoy.slice(0, 7) }
}

/** De enero al mes actual. */
export function esteAnio(hoy: string = hoyEnTegucigalpa()): ConsultaPorMeses {
  return { desde: `${hoy.slice(0, 4)}-01`, hasta: hoy.slice(0, 7) }
}

export interface AtajoDeRango {
  etiqueta: string
  consulta: ConsultaPorMeses
}

/** Rangos de meses que se eligen con un botón, en el orden en que se ofrecen. */
export function atajosDeRango(hoy: string = hoyEnTegucigalpa()): AtajoDeRango[] {
  return [
    { etiqueta: '3 meses', consulta: ultimosMeses(3, hoy) },
    { etiqueta: '6 meses', consulta: ultimosMeses(6, hoy) },
    { etiqueta: 'Este año', consulta: esteAnio(hoy) },
  ]
}
