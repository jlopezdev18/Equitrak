import { formatearLempiras, type FiltroDePago, type ResumenFactura } from '@equitrak/shared'
import { FileText } from 'lucide-react'
import { Link, useLoaderData, useSearchParams } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'
import { useCurrentAccount } from '../auth/session.ts'
import BarraDeCobro from './BarraDeCobro.tsx'
import EstadoDeLaFactura from './EstadoDeLaFactura.tsx'
import FiltroPorPago from './FiltroPorPago.tsx'
import { contarFacturas, describirCobro, filtroDePagoDe } from './formato.ts'
import type { facturasLoader } from './loaders.ts'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import EmptyState from '../../components/ui/EmptyState.tsx'
import ListaDeTarjetas, { TarjetaDeLista } from '../../components/ui/ListaDeTarjetas.tsx'
import PageHeader from '../../components/ui/PageHeader.tsx'
import Paginacion from '../../components/ui/Paginacion.tsx'
import Tabla from '../../components/ui/Tabla.tsx'
import { usePantallaEstrecha } from '../../components/ui/usePantallaEstrecha.ts'
import './lista.css'

const caption = 'Facturas emitidas'

/** Por qué la lista está vacía, según el filtro de pago. */
const sinFacturas: Record<FiltroDePago | 'todas', string> = {
  todas:
    'Aún no hay facturas. Se emiten al registrar la devolución de la última línea de un alquiler.',
  pagada: 'Ninguna factura vigente está pagada.',
  pendiente: 'Ninguna factura vigente tiene saldo pendiente.',
}

/**
 * Facturas emitidas, de la más reciente a la más antigua, con cuánto se ha
 * cobrado de cada una: una tabla en pantallas anchas y tarjetas en el teléfono,
 * con el mismo enlace al detalle. Las pestañas de pago y la página viven en la URL.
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
      <PageHeader
        title="Facturas"
        description="Se emiten al registrar la devolución de un alquiler."
      >
        {rol === 'admin' ? (
          <ButtonLink variant="secondary" to="/facturas/tasa-isv">
            Tasa de ISV
          </ButtonLink>
        ) : null}
      </PageHeader>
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
    <Tabla etiqueta="Lista de facturas" titulo={caption}>
      <thead>
        <tr>
          <th scope="col">Número</th>
          <th scope="col">Emisión</th>
          <th scope="col">Cliente</th>
          <th scope="col">Alquiler</th>
          <th scope="col" className="ui-table-number">
            Total
          </th>
          <th scope="col">Cobro</th>
          <th scope="col">Estado</th>
        </tr>
      </thead>
      <tbody>
        {facturas.map((factura) => (
          <tr key={factura.id} className={factura.anulada ? 'facturas-fila-anulada' : undefined}>
            <th scope="row" className="ui-table-nowrap">
              <Link to={`/facturas/${factura.id}`}>{factura.numero}</Link>
            </th>
            <td className="ui-table-nowrap">{formatearDia(factura.fechaEmision)}</td>
            <td>{factura.cliente}</td>
            <td className="ui-table-nowrap">
              <Link to={`/alquileres/${factura.alquilerId}`}>{`n.º ${factura.alquilerId}`}</Link>
            </td>
            <td className="ui-table-number">
              <TotalDeLaFactura factura={factura} />
            </td>
            <td className="facturas-cobro">
              <TextoDelCobro factura={factura} />
              {factura.anulada ? null : <BarraDeCobro factura={factura} />}
            </td>
            <td>
              <EstadoDeLaFactura factura={factura} />
            </td>
          </tr>
        ))}
      </tbody>
    </Tabla>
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
          estado={
            <span className="facturas-tarjeta-estado">
              <EstadoDeLaFactura factura={factura} />
              <TextoDelCobro factura={factura} />
            </span>
          }
          monto={<TotalDeLaFactura factura={factura} />}
        />
      ))}
    </ListaDeTarjetas>
  )
}

/** El total; tachado si la factura está anulada, porque no se cobra. */
function TotalDeLaFactura({ factura }: { factura: ResumenFactura }) {
  const total = formatearLempiras(factura.total)
  return factura.anulada ? <s>{total}</s> : total
}

/** «Saldo L 4,000.00 · 65 % cobrado», «Pagada completa» o «No se cobra». */
function TextoDelCobro({ factura }: { factura: ResumenFactura }) {
  return (
    <span className="facturas-cobro-texto" data-pagada={factura.pagada || undefined}>
      {describirCobro(factura)}
    </span>
  )
}
