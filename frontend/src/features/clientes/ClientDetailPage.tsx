import { Building2, Pencil, UserRound } from 'lucide-react'
import { useFetcher, useLoaderData } from 'react-router'
import AlquileresDelCliente from './AlquileresDelCliente.tsx'
import type { clientStatusAction } from './actions.ts'
import { clientTypeLabels, formatDate, formatPhone } from './format.ts'
import type { clientDetailLoader } from './loaders.ts'
import StatusBadge from './StatusBadge.tsx'
import Breadcrumbs from '../../components/ui/Breadcrumbs.tsx'
import Button from '../../components/ui/Button.tsx'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import SummaryHeader, { SummaryFact } from '../../components/ui/SummaryHeader.tsx'
import './detalle.css'

export default function ClientDetailPage() {
  const { client, alquileres } = useLoaderData<typeof clientDetailLoader>()
  const status = useFetcher<typeof clientStatusAction>()
  const { id, nombre, tipo, documento, telefono, direccion, activo, creadoEn } = client

  return (
    <div className="clientes">
      <title>{`${nombre} — Equitrak`}</title>
      <Breadcrumbs items={[{ label: 'Clientes', to: '/clientes' }, { label: nombre }]} />
      <SummaryHeader
        title={nombre}
        icon={tipo === 'empresa' ? <Building2 /> : <UserRound />}
        status={<StatusBadge active={activo} />}
        subtitle={`Registrado el ${formatDate(creadoEn)}`}
        actions={
          <>
            <ButtonLink variant="secondary" to={`/clientes/${id}/editar`}>
              <Pencil aria-hidden="true" />
              Editar
            </ButtonLink>
            <status.Form method="post">
              <Button
                variant="secondary"
                type="submit"
                name="activo"
                value={String(!activo)}
                disabled={status.state !== 'idle'}
              >
                {activo ? 'Marcar como inactivo' : 'Reactivar'}
              </Button>
            </status.Form>
          </>
        }
      >
        <SummaryFact label="Tipo">{clientTypeLabels[tipo]}</SummaryFact>
        <SummaryFact label="Documento">{documento}</SummaryFact>
        <SummaryFact label="Teléfono">{formatPhone(telefono)}</SummaryFact>
        <SummaryFact label="Dirección">{direccion}</SummaryFact>
      </SummaryHeader>
      {activo ? null : (
        <div className="clientes-note">
          Este cliente está inactivo: no aparece al crear alquileres, pero conserva su historial.
        </div>
      )}
      <div className="clientes-message" data-type={status.data?.type} role="status">
        {status.data?.message}
      </div>
      <AlquileresDelCliente clienteId={id} alquileres={alquileres} />
    </div>
  )
}
