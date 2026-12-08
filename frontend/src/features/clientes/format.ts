import type { TipoCliente } from '@equitrak/shared'

export const clientTypeLabels: Record<TipoCliente, string> = {
  persona: 'Persona',
  empresa: 'Empresa',
}

/** Muestra un número de Honduras como «+504 9999-0000»; los demás, tal como se guardan. */
export function formatPhone(phone: string): string {
  const local = /^\+504(\d{4})(\d{4})$/.exec(phone)
  return local ? `+504 ${local[1]}-${local[2]}` : phone
}

const dateFormat = new Intl.DateTimeFormat('es-HN', {
  dateStyle: 'long',
  timeZone: 'America/Tegucigalpa',
})

/** Fecha en la zona horaria de la empresa (ADR 0011), como «1 de diciembre de 2026». */
export function formatDate(isoDate: string): string {
  return dateFormat.format(new Date(isoDate))
}
