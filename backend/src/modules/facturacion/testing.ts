// Ayudantes de las pruebas de facturación: la sesión de quien consulta o
// cambia la tasa de ISV, y las facturas y los pagos que quedan guardados en la base.
import { asc, eq } from 'drizzle-orm'
import type { Conexion } from '../../shared/db.ts'
import { baseDePruebas } from '../../test/base-de-pruebas.ts'
import { crearPersonal } from '../../test/datos-de-prueba.ts'
import { sesiones } from '../auth/schema.ts'
import { generarToken, hashDelToken } from '../auth/sesiones.ts'
import { facturas, lineasFactura, pagos } from './schema.ts'

/**
 * Sesión vigente de un miembro aprobado del personal: por defecto la empleada
 * Ana López, o el admin Luis Mejía. Devuelve la cookie y su id.
 */
export async function iniciarSesion(
  rol: 'empleado' | 'admin' = 'empleado',
): Promise<{ cookie: string; personalId: number }> {
  const { id: personalId } = await crearPersonal({
    estadoCuenta: 'aprobada',
    rol,
    nombreCompleto: rol === 'admin' ? 'Luis Mejía' : 'Ana López',
  })
  const token = generarToken()
  await baseDePruebas()
    .insert(sesiones)
    .values({
      id: hashDelToken(token),
      personalId,
      expiraEn: new Date(Date.now() + 60_000),
      recordarme: false,
    })
  return { cookie: `equitrak_sesion=${token}`, personalId }
}

/**
 * Guarda un pago de la factura, en efectivo y a nombre de un empleado nuevo
 * salvo que se indique otro. Con `conexion`, dentro de esa transacción.
 */
export async function agregarPago(
  datos: Partial<typeof pagos.$inferInsert> & { facturaId: number; monto: string },
  conexion: Conexion = baseDePruebas(),
) {
  const registradoPor = datos.registradoPor ?? (await crearPersonal()).id
  const [fila] = await conexion
    .insert(pagos)
    .values({ fecha: '2027-03-15', metodo: 'efectivo', ...datos, registradoPor })
    .returning()
  return fila
}

/** Pagos guardados de la factura, en el orden en que se registraron. */
export function pagosDeLaFactura(facturaId: number) {
  return baseDePruebas()
    .select()
    .from(pagos)
    .where(eq(pagos.facturaId, facturaId))
    .orderBy(asc(pagos.id))
}

/** Facturas guardadas, en el orden en que se emitieron. */
export function facturasGuardadas() {
  return baseDePruebas().select().from(facturas).orderBy(asc(facturas.id))
}

/** Líneas guardadas de la factura, en el orden en que se emitieron. */
export function lineasDeLaFactura(facturaId: number) {
  return baseDePruebas()
    .select()
    .from(lineasFactura)
    .where(eq(lineasFactura.facturaId, facturaId))
    .orderBy(asc(lineasFactura.id))
}
