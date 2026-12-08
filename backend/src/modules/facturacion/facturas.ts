// Facturas como las devuelve la API: la de un alquiler, la lista y el detalle
// (docs/facturacion.md).
import {
  numeroDeFactura,
  type AnulacionDeFactura,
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
  buscarPaginaDeFacturas,
  type FilaFactura,
} from './repository.ts'

export function facturaNoEncontrada(): ErrorApp {
  return new ErrorApp(404, 'NO_ENCONTRADO', 'La factura no existe.')
}

/** Consulta de la lista (ADR 0011): `?pagina=&limite=`. */
export const consultaFacturasSchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(20),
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

function resumen(fila: FilaFactura, cliente: string): ResumenFactura {
  return {
    id: fila.id,
    numero: numeroDeFactura(fila.numero),
    alquilerId: fila.alquilerId,
    clienteId: fila.clienteId,
    cliente,
    fechaEmision: fila.fechaEmision,
    total: fila.total,
    anulada: fila.anuladaEn !== null,
  }
}

/** Página de facturas, de la de mayor número a la de menor, con el nombre de cada cliente. */
export async function listarFacturas(
  db: Db,
  { pagina, limite }: ConsultaFacturas,
): Promise<PaginaFacturas> {
  const { datos, total } = await buscarPaginaDeFacturas(db, { pagina, limite })
  const clientes = await obtenerClientes(db, [...new Set(datos.map(({ clienteId }) => clienteId))])
  const nombrePorId = new Map(clientes.map(({ id, nombre }) => [id, nombre]))
  return {
    datos: datos.map((fila) => resumen(fila, nombrePorId.get(fila.clienteId) ?? '')),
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
 * La factura con sus líneas, los datos del cliente que da clientes y el nombre
 * de quien la emitió y de quien la anuló, que da auth. Una factura que no existe: 404.
 */
export async function verFactura(db: Db, id: number): Promise<DetalleFactura> {
  const fila = await buscarFactura(db, id)
  if (!fila) throw facturaNoEncontrada()

  const [cliente, personal, lineas] = await Promise.all([
    obtenerCliente(db, fila.clienteId),
    nombresDelPersonal(
      db,
      [fila.emitidaPor, fila.anuladaPor].filter((personalId) => personalId !== null),
    ),
    buscarLineasFactura(db, id),
  ])
  return {
    ...resumen(fila, cliente?.nombre ?? ''),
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
  }
}
