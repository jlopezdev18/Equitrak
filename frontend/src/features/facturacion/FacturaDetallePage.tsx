import { Printer } from 'lucide-react'
import { useLoaderData } from 'react-router'
import { useCurrentAccount } from '../auth/session.ts'
import AnularFactura from './AnularFactura.tsx'
import DocumentoDeLaFactura from './DocumentoDeLaFactura.tsx'
import type { facturaLoader } from './loaders.ts'
import PagosDeLaFactura from './PagosDeLaFactura.tsx'
import Button from '../../components/ui/Button.tsx'
import PageHeader from '../../components/ui/PageHeader.tsx'

/**
 * Detalle de una factura: el comprobante como un documento y, a su lado, el
 * cobro y los pagos. Al imprimir, la hoja de estilos deja solo el documento.
 */
export default function FacturaDetallePage() {
  const factura = useLoaderData<typeof facturaLoader>()
  const isAdmin = useCurrentAccount().rol === 'admin'
  const titulo = `Factura ${factura.numero}`

  return (
    <div className="facturas facturas-comprobante">
      <title>{`${titulo} — Equitrak`}</title>
      <PageHeader
        title={titulo}
        breadcrumbs={[{ label: 'Facturas', to: '/facturas' }, { label: titulo }]}
      >
        <Button variant="secondary" type="button" onClick={() => window.print()}>
          <Printer aria-hidden="true" />
          Imprimir
        </Button>
      </PageHeader>
      <div className="facturas-detalle">
        <div className="facturas-detalle-principal">
          <DocumentoDeLaFactura factura={factura} titulo={titulo} />
          {isAdmin ? (
            <AnularFactura
              facturaId={factura.id}
              numero={factura.numero}
              anulada={factura.anulada}
            />
          ) : null}
        </div>
        <PagosDeLaFactura factura={factura} />
      </div>
    </div>
  )
}
