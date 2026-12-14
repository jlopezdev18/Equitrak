// La hora se toma en Tegucigalpa, como «hoy» en la API (ADR 0011): el saludo no
// depende de la zona horaria del navegador.
const formatoHora = new Intl.DateTimeFormat('es-HN', {
  hour: 'numeric',
  hourCycle: 'h23',
  timeZone: 'America/Tegucigalpa',
})

/** Hora de 0 a 23 de ese instante en Tegucigalpa. */
function horaEnTegucigalpa(instante: Date): number {
  return Number(formatoHora.format(instante))
}

/**
 * Saludo según la hora en Tegucigalpa: «Buenos días» de 5:00 a 11:59, «Buenas
 * tardes» de 12:00 a 18:59 y «Buenas noches» el resto.
 */
export function saludoSegunLaHora(instante: Date): string {
  const hora = horaEnTegucigalpa(instante)
  if (hora >= 5 && hora < 12) return 'Buenos días'
  if (hora >= 12 && hora < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

/** Primer nombre de la cuenta, p. ej. «José López» → «José». */
export function primerNombre(nombreCompleto: string): string {
  return nombreCompleto.trim().split(/\s+/)[0] ?? nombreCompleto
}

// Un día `AAAA-MM-DD` no tiene hora: se formatea en UTC para que no cambie de
// día al convertirlo (ADR 0011).
const formatoDiaDeLaSemana = new Intl.DateTimeFormat('es-HN', {
  weekday: 'long',
  timeZone: 'UTC',
})
const formatoFechaLarga = new Intl.DateTimeFormat('es-HN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** Día como «Martes, 8 de diciembre de 2026». */
export function formatearFechaLarga(fecha: string): string {
  const dia = new Date(`${fecha}T00:00:00Z`)
  const diaDeLaSemana = formatoDiaDeLaSemana.format(dia)
  const mayuscula = diaDeLaSemana.charAt(0).toLocaleUpperCase('es') + diaDeLaSemana.slice(1)
  return `${mayuscula}, ${formatoFechaLarga.format(dia)}`
}
