import { formatearLempiras, type ReporteIngresos } from '@equitrak/shared'
import { Link } from 'react-router'
import { formatearPorcentaje } from './formato.ts'
import { MuestraDeSerie } from './GraficoDeColumnas.tsx'

/**
 * Tarjetas con los totales del rango: lo facturado y lo cobrado, con la muestra
 * del color de su serie en el gráfico, el avance del cobro, el ISV y el saldo
 * pendiente, que lleva a las facturas por cobrar.
 */
export default function TotalesDeIngresos({ totales }: Pick<ReporteIngresos, 'totales'>) {
  const facturado = Number(totales.facturado)
  const avance = facturado > 0 ? (Number(totales.cobrado) / facturado) * 100 : null

  return (
    <ul className="reportes-totales" aria-label="Totales del rango">
      <li>
        <span className="reportes-total-titulo">
          <MuestraDeSerie serie={0} />
          Facturado
        </span>
        <span className="reportes-total-cifra">{formatearLempiras(totales.facturado)}</span>
        <span className="reportes-total-nota">Incluye ISV</span>
      </li>
      <li>
        <span className="reportes-total-titulo">
          <MuestraDeSerie serie={1} />
          Cobrado
        </span>
        <span className="reportes-total-cifra">{formatearLempiras(totales.cobrado)}</span>
        {avance === null ? null : (
          <>
            {/* La barra repite el porcentaje que se lee debajo. */}
            <svg className="reportes-total-avance" aria-hidden="true" focusable="false">
              <rect className="reportes-total-avance-pista" width="100%" height="100%" rx="3" />
              <rect
                className="reportes-serie-2"
                width={`${Math.min(avance, 100)}%`}
                height="100%"
                rx="3"
              />
            </svg>
            <span className="reportes-total-nota">
              {`${formatearPorcentaje(avance)} de lo facturado`}
            </span>
          </>
        )}
      </li>
      <li>
        <span className="reportes-total-titulo">ISV</span>
        <span className="reportes-total-cifra">{formatearLempiras(totales.isv)}</span>
      </li>
      <li className="reportes-total-pendiente" data-pendiente={Number(totales.saldo) > 0}>
        <span className="reportes-total-titulo">Saldo pendiente</span>
        <span className="reportes-total-cifra">{formatearLempiras(totales.saldo)}</span>
        <Link className="reportes-total-nota" to="/facturas?pago=pendiente">
          Ver facturas con saldo pendiente
        </Link>
      </li>
    </ul>
  )
}
