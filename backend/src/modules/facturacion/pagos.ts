// Pagos parciales de una factura (JOS-56, docs/facturacion.md): el personal los
// registra a mano, sin pasarela de pago (ADR 0012).
import {
  excedeElSaldo,
  formatearLempiras,
  hoyEnTegucigalpa,
  saldoDeFactura,
  type DatosPago,
  type DetalleFactura,
} from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { facturaNoEncontrada, verFactura } from './facturas.ts'
import { bloquearFactura, buscarPagos, insertarPago } from './repository.ts'

function facturaAnulada(): ErrorApp {
  return new ErrorApp(
    409,
    'FACTURA_ANULADA',
    'No se pueden registrar pagos en una factura anulada.',
  )
}

function montoMayorQueElSaldo(saldo: string): ErrorApp {
  return new ErrorApp(400, 'VALIDACION', 'Revise los campos marcados.', {
    monto: `El monto no puede ser mayor que el saldo pendiente: ${formatearLempiras(saldo)}.`,
  })
}

/**
 * Registra un pago de la factura hoy en Tegucigalpa, a nombre de quien lo
 * registra, y devuelve la factura con el saldo que queda.
 *
 * La factura se bloquea (`FOR UPDATE`) antes de calcular el saldo, así que dos
 * pagos simultáneos no superan el total: el segundo espera al primero y ve el
 * saldo que dejó. Una factura que no existe: 404; anulada: 409; un monto mayor
 * que el saldo pendiente: 400 junto al campo `monto`.
 */
export async function registrarPago(
  db: Db,
  facturaId: number,
  { monto, metodo }: DatosPago,
  personalId: number,
): Promise<DetalleFactura> {
  await db.transaction(async (tx) => {
    const factura = await bloquearFactura(tx, facturaId)
    if (!factura) throw facturaNoEncontrada()
    if (factura.anuladaEn) throw facturaAnulada()

    const pagos = await buscarPagos(tx, facturaId)
    const saldo = saldoDeFactura(
      factura.total,
      pagos.map((pago) => pago.monto),
    )
    if (excedeElSaldo(monto, saldo)) throw montoMayorQueElSaldo(saldo)

    await insertarPago(tx, {
      facturaId,
      fecha: hoyEnTegucigalpa(),
      monto,
      metodo,
      registradoPor: personalId,
    })
  })
  return verFactura(db, facturaId)
}
