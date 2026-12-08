import { z } from 'zod'
import { aCentavos, desdeCentavos } from './alquileres.ts'
import type { AnulacionDeFactura } from './anulacion.ts'
import type { Pago } from './pagos.ts'

// Facturas (docs/facturacion.md, ADR 0012 y 0013): comprobantes internos con
// subtotal, ISV y total. El frontend usa estas reglas con react-hook-form y el
// backend con `validar()` (ADR 0002).

/** Diezmilésimas en una unidad: la tasa de ISV se guarda con 4 decimales (`"0.1500"`). */
const DIEZMILESIMAS = 10_000n

/** Tasa como `"0.1500"` o `"0.15"`, en diezmilésimas enteras: 1500n. */
function aDiezmilesimas(tasa: string): bigint {
  const [enteros, decimales = ''] = tasa.split('.')
  return BigInt(enteros) * DIEZMILESIMAS + BigInt(decimales.padEnd(4, '0').slice(0, 4))
}

/**
 * Impuesto sobre un importe con una tasa de hasta 4 decimales, redondeado al
 * centavo y medio centavo hacia arriba: 15 % de `"0.10"` → `"0.02"`. Calcula con
 * enteros, sin coma flotante, así que no pierde centavos.
 */
export function impuestoSobre(importe: string, tasa: string): string {
  const producto = aCentavos(importe) * aDiezmilesimas(tasa)
  return desdeCentavos((producto + DIEZMILESIMAS / 2n) / DIEZMILESIMAS)
}

/** Número de la factura como se muestra: 123 → `"EQ-000123"`. */
export function numeroDeFactura(numero: number): string {
  return `EQ-${String(numero).padStart(6, '0')}`
}

/** Tasa como porcentaje, sin ceros de más: `"0.1500"` → `"15"`, `"0.0725"` → `"7.25"`. */
export function porcentajeDeTasa(tasa: string): string {
  // La tasa en diezmilésimas es el porcentaje en centésimas: 0.1550 → 1550n → 15.50 %.
  const centesimas = aDiezmilesimas(tasa)
  const enteros = String(centesimas / 100n)
  const resto = centesimas % 100n
  if (resto === 0n) return enteros
  const decimales = String(resto).padStart(2, '0')
  return `${enteros}.${decimales.endsWith('0') ? decimales[0] : decimales}`
}

/** Porcentaje de 0 a 100 con hasta 2 decimales: `15`, `15.5` o `7.25`. */
const patronPorcentaje = /^\d{1,3}(?:\.\d{1,2})?$/

const mensajes = {
  porcentajeVacio: 'Por favor, ingrese la tasa de ISV.',
  porcentaje: 'Ingrese un porcentaje de 0 a 100, con hasta 2 decimales (ej. 15).',
}

/**
 * Nueva tasa de ISV que fija el admin. El formulario la pide como porcentaje
 * (`15`) y la API la recibe como tasa con 4 decimales (`"0.1500"`), como la
 * guarda `numeric(5,4)`.
 */
export const tasaIsvSchema = z
  .object({
    porcentaje: z
      .union([z.string(), z.number()], mensajes.porcentajeVacio)
      .transform((valor, ctx) => {
        const texto = String(valor).trim()
        if (texto === '') {
          ctx.addIssue({ code: 'custom', message: mensajes.porcentajeVacio })
          return z.NEVER
        }
        if (!patronPorcentaje.test(texto)) {
          ctx.addIssue({ code: 'custom', message: mensajes.porcentaje })
          return z.NEVER
        }
        // El porcentaje en centésimas es la tasa en diezmilésimas: 15.5 % → 1550n → 0.1550.
        const [enteros, decimales = ''] = texto.split('.')
        const diezmilesimas = BigInt(enteros) * 100n + BigInt(decimales.padEnd(2, '0'))
        if (diezmilesimas > DIEZMILESIMAS) {
          ctx.addIssue({ code: 'custom', message: mensajes.porcentaje })
          return z.NEVER
        }
        return `${diezmilesimas / DIEZMILESIMAS}.${String(diezmilesimas % DIEZMILESIMAS).padStart(4, '0')}`
      }),
  })
  .transform(({ porcentaje }) => ({ tasa: porcentaje }))

/** Valores del formulario tal como se escriben. */
export type ValoresTasaIsv = z.input<typeof tasaIsvSchema>

/** Datos ya normalizados que recibe POST /api/tasas-isv. */
export type DatosTasaIsv = z.output<typeof tasaIsvSchema>

/** Respuesta de GET /api/tasas-isv/vigente: la tasa con que se emiten las facturas. */
export interface TasaIsvVigente {
  /** Tasa con 4 decimales, como `"0.1500"`. */
  tasa: string
  /** Fecha ISO en que el admin la fijó; null si rige la del 15 % por defecto. */
  registradaEn: string | null
  /** Nombre de quien la fijó; null si rige la del 15 % por defecto. */
  registradaPor: string | null
}

/** La factura de un alquiler, como la muestra su detalle. */
export interface FacturaDelAlquiler {
  id: number
  /** Número con su formato, como `"EQ-000123"`. */
  numero: string
  total: string
}

/** Factura como aparece en la lista de GET /api/facturas. */
export interface ResumenFactura {
  id: number
  /** Número con su formato, como `"EQ-000123"`. */
  numero: string
  alquilerId: number
  clienteId: number
  /** Nombre del cliente. */
  cliente: string
  /** Día de la emisión, `AAAA-MM-DD`. */
  fechaEmision: string
  total: string
  anulada: boolean
  /** El total menos la suma de sus pagos (JOS-56). */
  saldo: string
  /** Si el saldo es 0: la factura aparece como «Pagada». */
  pagada: boolean
}

/** Línea de la factura: la copia de una línea del alquiler al emitirla. */
export interface LineaDeFactura {
  id: number
  /** Código y nombre del equipo al emitir: «EXC-001 Excavadora CAT 320». */
  descripcion: string
  dias: number
  tarifaDiaria: string
  cargoPorRetraso: string
  /** Días × tarifa diaria + cargo por retraso. */
  importe: string
}

/** Factura con sus líneas, como la devuelve GET /api/facturas/:id. */
export interface DetalleFactura extends ResumenFactura {
  /** Documento (RTN o identidad) y dirección del cliente, para el comprobante. */
  documentoCliente: string
  direccionCliente: string
  subtotal: string
  /** Tasa de ISV con que se emitió, como `"0.1500"`. */
  tasaIsv: string
  isv: string
  /** Nombre de quien registró la devolución que la emitió. */
  emitidaPor: string
  motivoAnulacion: string | null
  /** Fecha, motivo y admin de la anulación; null mientras la factura está vigente. */
  anulacion: AnulacionDeFactura | null
  lineas: LineaDeFactura[]
  /** Pagos de la factura, en el orden en que se registraron. */
  pagos: Pago[]
}

/** Página de facturas, de la más reciente a la más antigua. */
export interface PaginaFacturas {
  datos: ResumenFactura[]
  pagina: number
  limite: number
  total: number
}
