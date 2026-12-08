import { z } from 'zod'
import type { EstadoMostrado } from './disponibilidad.ts'

// Reglas de los equipos del catálogo (docs/equipos.md). El frontend las usa con
// react-hook-form y el backend con `validar()` (ADR 0002). Normalizan los valores:
// quitan los espacios externos y dejan la tarifa con 2 decimales.

/** Estados físicos que guarda seguimiento (ADR 0008), en el orden en que se muestran. */
export const estadosFisicos = [
  'disponible',
  'alquilado',
  'en_mantenimiento',
  'fuera_de_servicio',
] as const

export type EstadoFisico = (typeof estadosFisicos)[number]

/** Mayor valor de una columna `integer` de PostgreSQL, como los ids. */
const ID_MAXIMO = 2_147_483_647

/** `numeric(12,2)`: hasta 10 dígitos enteros y 2 decimales, en lempiras. */
const patronTarifa = /^\d{1,10}(?:\.\d{1,2})?$/

/** Enteros con comas en los miles, como `1,250`. Una coma decimal (`1500,50`) no lo cumple. */
const patronMiles = /^\d{1,3}(?:,\d{3})+(?:\.|$)/

/**
 * Tarifa diaria con 2 decimales, como la guarda `numeric(12,2)`, o null si no es
 * un importe en lempiras mayor que 0. Ignora los espacios externos y las comas de
 * los miles: `1,250.5` → `1250.50`. No pasa por `number`, así que no redondea.
 */
export function normalizarTarifa(valor: string): string | null {
  const texto = valor.trim()
  if (texto.includes(',') && !patronMiles.test(texto)) return null
  const compacto = texto.replaceAll(',', '')
  if (!patronTarifa.test(compacto)) return null

  const [enteros, decimales = ''] = compacto.split('.')
  const tarifa = `${enteros.replace(/^0+(?=\d)/, '')}.${decimales.padEnd(2, '0')}`
  return /[1-9]/.test(tarifa) ? tarifa : null
}

/**
 * Separa los enteros en grupos de 3 dígitos desde la derecha: `4500` → `4,500`.
 * Recorre la cadena una sola vez, sin la búsqueda hacia adelante de una expresión
 * regular, cuyo coste crece con el cuadrado del número de dígitos.
 */
function separarMiles(enteros: string): string {
  const grupos: string[] = []
  for (let fin = enteros.length; fin > 0; fin -= 3) {
    grupos.unshift(enteros.slice(Math.max(0, fin - 3), fin))
  }
  return grupos.join(',')
}

/** Importe en lempiras con 2 decimales y separador de miles: `4500.5` → `L 4,500.50`. */
export function formatearLempiras(importe: string): string {
  const [enteros, decimales = ''] = importe.split('.')
  return `L ${separarMiles(enteros)}.${decimales.padEnd(2, '0').slice(0, 2)}`
}

const mensajes = {
  categoriaId: 'Por favor, elija la categoría del equipo.',
  codigoInterno: 'Por favor, ingrese el código interno.',
  numeroSerie: 'Por favor, ingrese el número de serie.',
  nombre: 'Por favor, ingrese el nombre del equipo.',
  tarifaVacia: 'Por favor, ingrese la tarifa diaria.',
  tarifa: 'Ingrese la tarifa en lempiras, mayor que 0 y con hasta 2 decimales (ej. 1500.00).',
}

/** Texto obligatorio de hasta `maximo` caracteres, sin los espacios externos. */
function textoObligatorio(mensaje: string, nombreDelCampo: string, maximo: number) {
  return z
    .string(mensaje)
    .trim()
    .min(1, mensaje)
    .max(maximo, `${nombreDelCampo} debe tener como máximo ${maximo} caracteres.`)
}

export const equipoSchema = z.object({
  // El formulario la envía como el texto del `<select>`; la API la guarda como número.
  categoriaId: z.union([z.number(), z.string()], mensajes.categoriaId).transform((valor, ctx) => {
    const id = typeof valor === 'number' ? valor : Number(valor.trim() || Number.NaN)
    if (Number.isInteger(id) && id >= 1 && id <= ID_MAXIMO) return id
    ctx.addIssue({ code: 'custom', message: mensajes.categoriaId })
    return z.NEVER
  }),
  codigoInterno: textoObligatorio(mensajes.codigoInterno, 'El código interno', 30),
  numeroSerie: textoObligatorio(mensajes.numeroSerie, 'El número de serie', 60),
  nombre: textoObligatorio(mensajes.nombre, 'El nombre', 100),
  tarifaDiaria: z.union([z.string(), z.number()], mensajes.tarifaVacia).transform((valor, ctx) => {
    const texto = String(valor)
    const tarifa = normalizarTarifa(texto)
    if (tarifa) return tarifa
    ctx.addIssue({
      code: 'custom',
      message: texto.trim() === '' ? mensajes.tarifaVacia : mensajes.tarifa,
    })
    return z.NEVER
  }),
})

/** Valores del formulario tal como se escriben. */
export type ValoresEquipo = z.input<typeof equipoSchema>

/** Datos ya normalizados que se guardan. */
export type DatosEquipo = z.output<typeof equipoSchema>

/**
 * Equipo como lo devuelve la API (docs/equipos.md). El estado físico y la
 * ubicación declarada vienen de seguimiento, y el estado mostrado, de alquileres.
 */
export interface Equipo {
  id: number
  categoriaId: number
  /** Nombre de la categoría. */
  categoria: string
  codigoInterno: string
  numeroSerie: string
  nombre: string
  /** Lempiras con 2 decimales, como texto para no perder precisión: `"4500.00"`. */
  tarifaDiaria: string
  estadoFisico: EstadoFisico
  /** Lo que ve el personal: el estado físico, o «reservado» (ADR 0008). */
  estadoMostrado: EstadoMostrado
  ubicacionDeclarada: string
  /** Fecha ISO del alta. */
  creadoEn: string
}

/** Página de GET /api/equipos (ADR 0011). */
export interface PaginaEquipos {
  datos: Equipo[]
  pagina: number
  limite: number
  total: number
}
