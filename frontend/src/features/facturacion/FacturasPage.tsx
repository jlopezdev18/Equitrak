import { formatearLempiras, type FiltroDePago, type ResumenFactura } from '@equitrak/shared'
import { FileText } from 'lucide-react'
import { Link, useLoaderData, useSearchParams } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'
import { useCurrentAccount } from '../auth/session.ts'
import EstadoDeLaFactura from './EstadoDeLaFactura.tsx'
import FiltroPorPago from './FiltroPorPago.tsx'
import { contarFacturas, filtroDePagoDe } from './formato.ts'
import type { facturasLoader } from './loaders.ts'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import EmptyState from '../../components/ui/EmptyState.tsx'
import ListaDeTarjetas, { TarjetaDeLista } from '../../components/ui/ListaDeTarjetas.tsx'
import Paginacion from '../../components/ui/Paginacion.tsx'
import { usePantallaEstrecha } from '../../components/ui/usePantallaEstrecha.ts'

const caption = 'Facturas emitidas'

/** Por qué la lista está vacía, según el filtro de pago. */
const sinFacturas: Record<FiltroDePago | 'todas', string> = {
  todas:
    'Aún no hay facturas. Se emiten al registrar la devolución de la última línea de un alquiler.',
  pagada: 'Ninguna factura vigente está pagada.',
  pendiente: 'Ninguna factura vigente tiene saldo pendiente.',
}

/**
 * Facturas emitidas, de la más reciente a la más antigua, con su saldo: una
 * tabla en pantallas anchas y tarjetas en el teléfono, con el mismo enlace al
 * detalle. El filtro de pago y la página viven en la URL.
 */
export default function FacturasPage() {
  const { datos, pagina, limite, total } = useLoaderData<typeof facturasLoader>()
  const { rol } = useCurrentAccount()
  const [searchParams] = useSearchParams()
  const pago = filtroDePagoDe(searchParams.get('pago'))
  const telefono = usePantallaEstrecha()

  return (
    <div className="facturas">
      <title>Facturas — Equitrak</title>
      <div className="facturas-header">
        <h1>Facturas</h1>
        {rol === 'admin' ? (
          <Link className="facturas-link" to="/facturas/tasa-isv">
            Tasa de ISV
          </Link>
        ) : null}
      </div>
      <FiltroPorPago />
      {/* Sin facturas, el aviso visible es el de EmptyState; el estado se sigue anunciando. */}
      <p role="status" className={total === 0 ? 'visually-hidden' : undefined}>
        {total === 0 ? sinFacturas[pago ?? 'todas'] : contarFacturas(total)}
      </p>
      {total === 0 ? <SinFacturas filtrada={pago !== null} /> : null}
      {datos.length > 0 && telefono ? <TarjetasDeFacturas facturas={datos} /> : null}
      {datos.length > 0 && !telefono ? <TablaDeFacturas facturas={datos} /> : null}
      <Paginacion pagina={pagina} limite={limite} total={total} />
    </div>
  )
}

function SinFacturas({ filtrada }: { filtrada: boolean }) {
  return filtrada ? (
    <EmptyState title="Sin resultados" icon={<FileText />}>
      <p>Pruebe con otro filtro de pago.</p>
      <ButtonLink variant="secondary" to="/facturas">
        Ver todas las facturas
      </ButtonLink>
    </EmptyState>
  ) : (
    <EmptyState title="Sin facturas todavía" icon={<FileText />}>
      <p>Cada factura se emite al registrar la devolución de un alquiler.</p>
      <ButtonLink variant="secondary" to="/alquileres">
        Ver alquileres
      </ButtonLink>
    </EmptyState>
  )
}

function TablaDeFacturas({ facturas }: { facturas: ResumenFactura[] }) {
  return (
    <div className="facturas-table" role="region" aria-label={caption} tabIndex={0}>
      <table>
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Número</th>
            <th scope="col">Emisión</th>
            <th scope="col">Cliente</th>
            <th scope="col">Alquiler</th>
            <th scope="col" className="facturas-number">
              Total
            </th>
            <th scope="col" className="facturas-number">
              Saldo
            </th>
            <th scope="col">Estado</th>
          </tr>
        </thead>
        <tbody>
          {facturas.map((factura) => (
            <tr key={factura.id}>
              <td className="facturas-nowrap">
                <Link to={`/facturas/${factura.id}`}>{factura.numero}</Link>
              </td>
              <td className="facturas-nowrap">{formatearDia(factura.fechaEmision)}</td>
              <td>{factura.cliente}</td>
              <td className="facturas-nowrap">
                <Link to={`/alquileres/${factura.alquilerId}`}>{`n.º ${factura.alquilerId}`}</Link>
              </td>
              <td className="facturas-number">{formatearLempiras(factura.total)}</td>
              <td className="facturas-number">{formatearLempiras(factura.saldo)}</td>
              <td>
                <EstadoDeLaFactura factura={factura} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TarjetasDeFacturas({ facturas }: { facturas: ResumenFactura[] }) {
  return (
    <ListaDeTarjetas etiqueta={caption}>
      {facturas.map((factura) => (
        <TarjetaDeLista
          key={factura.id}
          to={`/facturas/${factura.id}`}
          titulo={factura.numero}
          detalle={`${factura.cliente} · ${formatearDia(factura.fechaEmision)}`}
          estado={<EstadoDeLaFactura factura={factura} />}
          monto={formatearLempiras(factura.total)}
        />
      ))}
    </ListaDeTarjetas>
  )
}
