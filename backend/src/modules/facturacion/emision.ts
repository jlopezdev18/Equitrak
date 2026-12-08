import { hoyEnTegucigalpa, numeroDeFactura, type FacturaDelAlquiler } from '@equitrak/shared'
import type { Transaccion } from '../../shared/db.ts'
import { importesDeFactura, type LineaAFacturar } from './importes.ts'
import { insertarFactura, insertarLineasFactura, siguienteNumero } from './repository.ts'
import { tasaIsvVigente } from './tasa-isv.ts'

/** El alquiler que se factura: a qué cliente se emite. */
export interface AlquilerAFacturar {
  id: number
  clienteId: number
}

/** Línea devuelta del alquiler, con lo que la factura copia de ella. */
export interface LineaDevuelta extends LineaAFacturar {
  lineaAlquilerId: number
  /** Código y nombre del equipo, como «EXC-001 Excavadora CAT 320». */
  descripcion: string
}

/**
 * Emite la factura del alquiler hoy en Tegucigalpa, a nombre de quien registró
 * la última devolución (ADR 0013). Alquileres la llama dentro de la transacción
 * de esa devolución: si algo falla, no queda factura ni se gasta su número.
 *
 * Toma el siguiente número del contador, calcula los importes con la tasa de ISV
 * vigente y guarda la factura con esa tasa y una copia de cada línea, así que
 * cambiar después la tasa o la tarifa no la modifica (ADR 0015).
 */
export async function emitirFactura(
  tx: Transaccion,
  alquiler: AlquilerAFacturar,
  lineasDevueltas: readonly LineaDevuelta[],
  emitidaPor: number,
): Promise<FacturaDelAlquiler> {
  const tasaIsv = await tasaIsvVigente(tx)
  const { lineas, subtotal, isv, total } = importesDeFactura(lineasDevueltas, tasaIsv)
  const numero = await siguienteNumero(tx)

  const factura = await insertarFactura(tx, {
    numero,
    alquilerId: alquiler.id,
    clienteId: alquiler.clienteId,
    fechaEmision: hoyEnTegucigalpa(),
    subtotal,
    tasaIsv,
    isv,
    total,
    emitidaPor,
  })
  await insertarLineasFactura(
    tx,
    lineas.map((linea) => ({
      facturaId: factura.id,
      lineaAlquilerId: linea.lineaAlquilerId,
      descripcion: linea.descripcion,
      dias: linea.dias,
      tarifaDiaria: linea.tarifaDiaria,
      cargoPorRetraso: linea.cargoPorRetraso,
      importe: linea.importe,
    })),
  )
  return { id: factura.id, numero: numeroDeFactura(numero), total }
}
