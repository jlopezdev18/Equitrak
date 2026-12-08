// Facturas como las devuelve la API: la de un alquiler, la lista y el detalle
// (docs/facturacion.md).
import {
  filtrosDePago,
  numeroDeFactura,
  type AnulacionDeFactura,
  saldoDeFactura,
  type DetalleFactura,
  type FacturaDelAlquiler,
  type PaginaFacturas,
  type ResumenFactura,
} from '@equitrak/shared'
import { z } from 'zod'
import type { Conexion, Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { nombresDelPersonal } from '../auth/index.ts'
import { obtenerCliente, obtenerClientes } from '../clientes/index.ts'
import {
  buscarFactura,
  buscarFacturaDelAlquiler,
  buscarLineasFactura,
  buscarPagos,
  buscarPaginaDeFacturas,
  type FilaFactura,
} from './repository.ts'

export function facturaNoEncontrada(): ErrorApp {
  return new ErrorApp(404, 'NO_ENCONTRADO', 'La factura no existe.')
}

/** Consulta de la lista (ADR 0011): `?pagina=&limite=` y, opcional, `?pago=pagada|pendiente`. */
export const consultaFacturasSchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(20),
  pago: z.enum(filtrosDePago).optional(),
})

export type ConsultaFacturas = z.output<typeof consultaFacturasSchema>

/** La factura de un alquiler, o null si aún no se emitió. Alquileres la muestra en su detalle. */
export async function facturaDelAlquiler(
  db: Conexion,
  alquilerId: number,
): Promise<FacturaDelAlquiler | null> {
  const factura = await buscarFacturaDelAlquiler(db, alquilerId)
  if (!factura) return null
  return { id: factura.id, numero: numeroDeFactura(factura.numero), total: factura.total }
}

function resumen(fila: FilaFactura, cliente: string, saldo: string): ResumenFactura {
  return {
    id: fila.id,
    numero: numeroDeFactura(fila.numero),
    alquilerId: fila.alquilerId,
    clienteId: fila.clienteId,
    cliente,
    fechaEmision: fila.fechaEmision,
    total: fila.total,
    anulada: fila.anuladaEn !== null,
    saldo,
    pagada: Number(saldo) === 0,
  }
}

/**
 * Página de facturas, de la de mayor número a la de menor, con el nombre de
 * cada cliente y su saldo. Con `pago`, solo las vigentes pagadas o con saldo pendiente.
 */
export async function listarFacturas(
  db: Db,
  { pagina, limite, pago }: ConsultaFacturas,
): Promise<PaginaFacturas> {
  const { datos, total } = await buscarPaginaDeFacturas(db, { pagina, limite, pago })
  const clientes = await obtenerClientes(db, [...new Set(datos.map(({ clienteId }) => clienteId))])
  const nombrePorId = new Map(clientes.map(({ id, nombre }) => [id, nombre]))
  return {
    datos: datos.map((fila) => resumen(fila, nombrePorId.get(fila.clienteId) ?? '', fila.saldo)),
    pagina,
    limite,
    total,
  }
}

/** Fecha, motivo y autor de la anulación, o null si la factura está vigente. */
function anulacionDe(fila: FilaFactura, nombres: Map<number, string>): AnulacionDeFactura | null {
  const { anuladaEn, anuladaPor, motivoAnulacion } = fila
  if (!anuladaEn || !anuladaPor || !motivoAnulacion) return null
  return {
    fecha: anuladaEn.toISOString(),
    motivo: motivoAnulacion,
    anuladaPor: nombres.get(anuladaPor) ?? '',
  }
}

/**
 * La factura con sus líneas, sus pagos y su saldo, los datos del cliente que
 * da clientes y los nombres de quien la emitió y de quien registró cada pago,
 * que da auth. Una factura que no existe: 404.
 */
export async function verFactura(db: Db, id: number): Promise<DetalleFactura> {
  const fila = await buscarFactura(db, id)
  if (!fila) throw facturaNoEncontrada()

  const [cliente, lineas, pagos] = await Promise.all([
    obtenerCliente(db, fila.clienteId),
    nombresDelPersonal(
      db,
      [fila.emitidaPor, fila.anuladaPor].filter((personalId) => personalId !== null),
    ),
    buscarLineasFactura(db, id),
    buscarPagos(db, id),
  ])
  const personal = await nombresDelPersonal(db, [
    ...new Set([fila.emitidaPor, ...pagos.map(({ registradoPor }) => registradoPor)]),
  ])
  const saldo = saldoDeFactura(
    fila.total,
    pagos.map(({ monto }) => monto),
  )
  return {
    ...resumen(fila, cliente?.nombre ?? '', saldo),
    documentoCliente: cliente?.documento ?? '',
    direccionCliente: cliente?.direccion ?? '',
    subtotal: fila.subtotal,
    tasaIsv: fila.tasaIsv,
    isv: fila.isv,
    emitidaPor: personal.get(fila.emitidaPor) ?? '',
    motivoAnulacion: fila.motivoAnulacion,
    anulacion: anulacionDe(fila, personal),
    lineas: lineas.map(
      ({ id: lineaId, descripcion, dias, tarifaDiaria, cargoPorRetraso, importe }) => ({
        id: lineaId,
        descripcion,
        dias,
        tarifaDiaria,
        cargoPorRetraso,
        importe,
      }),
    ),
    pagos: pagos.map(({ id: pagoId, fecha, monto, metodo, registradoPor }) => ({
      id: pagoId,
      fecha,
      monto,
      metodo,
      registradoPor: personal.get(registradoPor) ?? '',
    })),
  }
}
