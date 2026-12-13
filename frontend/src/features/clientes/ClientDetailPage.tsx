import { useFetcher, useLoaderData } from 'react-router'
import type { clientStatusAction } from './actions.ts'
import { clientTypeLabels, formatDate, formatPhone } from './format.ts'
import type { clientLoader } from './loaders.ts'
import StatusBadge from './StatusBadge.tsx'
import Button from '../../components/ui/Button.tsx'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import PageHeader from '../../components/ui/PageHeader.tsx'

export default function ClientDetailPage() {
  const client = useLoaderData<typeof clientLoader>()
  const status = useFetcher<typeof clientStatusAction>()
  const { id, nombre, tipo, documento, telefono, direccion, activo, creadoEn } = client

  return (
    <div className="clientes">
      <title>{`${nombre} — Equitrak`}</title>
      <PageHeader
        title={nombre}
        breadcrumbs={[{ label: 'Clientes', to: '/clientes' }, { label: nombre }]}
      />
      {activo ? null : (
        <div className="clientes-note">
          Este cliente está inactivo: no aparece al crear alquileres, pero conserva su historial.
        </div>
      )}
      <dl className="clientes-details">
        <div>
          <dt>Tipo</dt>
          <dd>{clientTypeLabels[tipo]}</dd>
        </div>
        <div>
          <dt>Documento</dt>
          <dd>{documento}</dd>
        </div>
        <div>
          <dt>Teléfono</dt>
          <dd>{formatPhone(telefono)}</dd>
        </div>
        <div>
          <dt>Dirección</dt>
          <dd>{direccion}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>
            <StatusBadge active={activo} />
          </dd>
        </div>
        <div>
          <dt>Registrado el</dt>
          <dd>{formatDate(creadoEn)}</dd>
        </div>
      </dl>
      <div className="clientes-actions">
        <ButtonLink to={`/clientes/${id}/editar`}>Editar</ButtonLink>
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
      </div>
      <div className="clientes-message" data-type={status.data?.type} role="status">
        {status.data?.message}
      </div>
    </div>
  )
}
