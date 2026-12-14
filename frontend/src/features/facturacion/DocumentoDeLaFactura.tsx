import { formatearLempiras, porcentajeDeTasa, type DetalleFactura } from '@equitrak/shared'
import { useId } from 'react'
import { Link } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'
import AvisoDeAnulacion from './AvisoDeAnulacion.tsx'
import EstadoDeLaFactura from './EstadoDeLaFactura.tsx'
import { usePantallaEstrecha } from '../../components/ui/usePantallaEstrecha.ts'
import './documento.css'

type Linea = DetalleFactura['lineas'][number]

interface DocumentoDeLaFacturaProps {
  factura: DetalleFactura
  /** «Factura EQ-000123»: el nombre del documento. */
  titulo: string
}

/**
 * El comprobante como un documento imprimible: la marca y el número, la ficha
 * del cliente y de la emisión, el aviso si está anulada, las líneas y, al pie,
 * el subtotal, el ISV y el total. Las líneas son una tabla en pantallas anchas
 * y una lista en el teléfono, para que los importes se lean sin desplazarse.
 */
export default function DocumentoDeLaFactura({ factura, titulo }: DocumentoDeLaFacturaProps) {
  const detalleId = useId()
  const telefono = usePantallaEstrecha()
  const isv = `ISV (${porcentajeDeTasa(factura.tasaIsv)} %)`

  return (
    <article className="facturas-documento" aria-label={titulo}>
      <header className="facturas-documento-cabecera">
        <div className="facturas-documento-marca">
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <path className="facturas-logo-arriba" d="M19 9h38l-8 12H11Z" />
            <path className="facturas-logo-centro" d="M12 26h38l-8 12H4Z" />
            <path className="facturas-logo-abajo" d="M22 43h38l-8 12H14Z" />
          </svg>
          <div>
            <p className="facturas-documento-empresa">Equitrak</p>
            <p className="facturas-documento-giro">Alquiler de maquinaria</p>
          </div>
        </div>
        <div className="facturas-documento-numero">
          <p className="facturas-documento-etiqueta">Número</p>
          <p className="facturas-documento-valor">{factura.numero}</p>
        </div>
      </header>
      <dl className="facturas-documento-ficha">
        <div>
          <dt>Cliente</dt>
          <dd>{factura.cliente}</dd>
        </div>
        <div>
          <dt>Documento</dt>
          <dd>{factura.documentoCliente}</dd>
        </div>
        <div>
          <dt>Dirección</dt>
          <dd>{factura.direccionCliente}</dd>
        </div>
        <div>
          <dt>Fecha de emisión</dt>
          <dd>{formatearDia(factura.fechaEmision)}</dd>
        </div>
        <div>
          <dt>Alquiler</dt>
          <dd>
            <Link to={`/alquileres/${factura.alquilerId}`}>{`n.º ${factura.alquilerId}`}</Link>
          </dd>
        </div>
        <div>
          <dt>Emitida por</dt>
          <dd>{factura.emitidaPor}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>
            <EstadoDeLaFactura factura={factura} />
          </dd>
        </div>
      </dl>
      {factura.anulacion ? <AvisoDeAnulacion anulacion={factura.anulacion} /> : null}
      <h2 id={detalleId} className="visually-hidden">
        Detalle de la factura
      </h2>
      {telefono ? (
        <>
          <ul className="facturas-documento-lista" aria-labelledby={detalleId}>
            {factura.lineas.map((linea) => (
              <li key={linea.id}>
                <span className="facturas-documento-linea">
                  <span className="facturas-documento-equipo">{linea.descripcion}</span>
                  <span className="facturas-documento-calculo">{calculoDeLaLinea(linea)}</span>
                </span>
                <span className="facturas-importe">{formatearLempiras(linea.importe)}</span>
              </li>
            ))}
          </ul>
          <dl className="facturas-documento-importes">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatearLempiras(factura.subtotal)}</dd>
            </div>
            <div>
              <dt>{isv}</dt>
              <dd>{formatearLempiras(factura.isv)}</dd>
            </div>
            <div className="facturas-total">
              <dt>Total</dt>
              <dd>{formatearLempiras(factura.total)}</dd>
            </div>
          </dl>
        </>
      ) : (
        <div
          className="facturas-documento-lineas"
          role="region"
          aria-labelledby={detalleId}
          tabIndex={0}
        >
          <table aria-labelledby={detalleId}>
            <thead>
              <tr>
                <th scope="col">Equipo</th>
                <th scope="col" className="facturas-number">
                  Días
                </th>
                <th scope="col" className="facturas-number">
                  Tarifa diaria
                </th>
                <th scope="col" className="facturas-number">
                  Cargo por retraso
                </th>
                <th scope="col" className="facturas-number">
                  Importe
                </th>
              </tr>
            </thead>
            <tbody>
              {factura.lineas.map((linea) => (
                <tr key={linea.id}>
                  <td>{linea.descripcion}</td>
                  <td className="facturas-number">{linea.dias}</td>
                  <td className="facturas-number">{formatearLempiras(linea.tarifaDiaria)}</td>
                  <td className="facturas-number">{formatearLempiras(linea.cargoPorRetraso)}</td>
                  <td className="facturas-number facturas-importe">
                    {formatearLempiras(linea.importe)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="facturas-subtotal">
                <th scope="row" colSpan={4}>
                  Subtotal
                </th>
                <td className="facturas-number">{formatearLempiras(factura.subtotal)}</td>
              </tr>
              <tr>
                <th scope="row" colSpan={4}>
                  {isv}
                </th>
                <td className="facturas-number">{formatearLempiras(factura.isv)}</td>
              </tr>
              <tr className="facturas-total">
                <th scope="row" colSpan={4}>
                  Total
                </th>
                <td className="facturas-number">{formatearLempiras(factura.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <p className="facturas-documento-nota">
        Comprobante interno: no es una factura fiscal del SAR. Cada línea cobra sus días de alquiler
        por la tarifa diaria más el cargo por retraso.
      </p>
    </article>
  )
}

/** «10 días × L 1,500.00 + L 3,000.00 por retraso», o sin el cargo si no lo hay. */
function calculoDeLaLinea({ dias, tarifaDiaria, cargoPorRetraso }: Linea): string {
  const calculo = `${dias} ${dias === 1 ? 'día' : 'días'} × ${formatearLempiras(tarifaDiaria)}`
  return Number(cargoPorRetraso) > 0
    ? `${calculo} + ${formatearLempiras(cargoPorRetraso)} por retraso`
    : calculo
}
