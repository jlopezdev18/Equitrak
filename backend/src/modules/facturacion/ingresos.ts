// Ingresos por mes (docs/reportes.md): lo que exporta index.ts para que
// reportes muestre los ingresos sin leer estas tablas (ADR 0001).
import {
  mesesDelRango,
  mesSiguiente,
  saldoDeFactura,
  type ConsultaPorMeses,
  type IngresosDelMes,
} from '@equitrak/shared'
import { sql } from 'drizzle-orm'
import type { Conexion } from '../../shared/db.ts'
import { facturas, pagos } from './schema.ts'

type FilaDelMes = Omit<IngresosDelMes, 'saldo'>

/**
 * Las facturas vigentes emitidas en cada mes de `desde` a `hasta`, ambos
 * incluidos: cuántas son, la suma de sus totales y de su ISV, y lo pagado de
 * ellas en cualquier fecha. Las anuladas no cuentan, ni sus pagos. Cada mes del
 * rango aparece, con ceros si no hubo facturas.
 */
export async function ingresosPorMes(
  db: Conexion,
  { desde, hasta }: ConsultaPorMeses,
): Promise<IngresosDelMes[]> {
  // Las sumas se convierten a numeric(14, 2) para que un mes sin pagos dé «0.00».
  const { rows } = await db.execute<FilaDelMes>(sql`
    select
      to_char(factura.fecha_emision, 'YYYY-MM') as mes,
      count(*)::int as facturas,
      sum(factura.total)::numeric(14, 2)::text as facturado,
      sum(factura.isv)::numeric(14, 2)::text as isv,
      sum(coalesce(pagado.monto, 0))::numeric(14, 2)::text as cobrado
    from ${facturas} factura
    left join lateral (
      select sum(pago.monto) as monto from ${pagos} pago where pago.factura_id = factura.id
    ) pagado on true
    where factura.anulada_en is null
      and factura.fecha_emision >= ${`${desde}-01`}::date
      and factura.fecha_emision < ${`${mesSiguiente(hasta)}-01`}::date
    group by 1
  `)
  const porMes = new Map(rows.map((fila) => [fila.mes, fila]))

  return mesesDelRango(desde, hasta).map((mes) => {
    const fila = porMes.get(mes) ?? {
      mes,
      facturas: 0,
      facturado: '0.00',
      isv: '0.00',
      cobrado: '0.00',
    }
    return { ...fila, saldo: saldoDeFactura(fila.facturado, [fila.cobrado]) }
  })
}
