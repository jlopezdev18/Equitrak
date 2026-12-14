import { formatearLempiras } from '@equitrak/shared'
import { useLoaderData } from 'react-router'
import { useCurrentAccount } from '../../auth/session.ts'
import { formatDate } from '../../clientes/format.ts'
import BajaYReactivacion from './BajaYReactivacion.tsx'
import EstadoBadge from './EstadoBadge.tsx'
import HistorialEstado from './HistorialEstado.tsx'
import type { equipoLoader } from './loaders.ts'
import OrdenesDeMantenimiento from './OrdenesDeMantenimiento.tsx'
import UbicacionDeclarada from './UbicacionDeclarada.tsx'
import ButtonLink from '../../../components/ui/ButtonLink.tsx'
import PageHeader from '../../../components/ui/PageHeader.tsx'

export default function EquipoDetallePage() {
  const { equipo, historial, ordenes } = useLoaderData<typeof equipoLoader>()
  const isAdmin = useCurrentAccount().rol === 'admin'
  const {
    id,
    nombre,
    codigoInterno,
    numeroSerie,
    categoria,
    tarifaDiaria,
    estadoFisico,
    estadoMostrado,
    ubicacionDeclarada,
    creadoEn,
  } = equipo

  return (
    <div className="equipos">
      <title>{`${nombre} — Equitrak`}</title>
      <PageHeader
        title={nombre}
        breadcrumbs={[{ label: 'Equipos', to: '/equipos' }, { label: nombre }]}
      />
      <dl className="equipos-details">
        <div>
          <dt>Código interno</dt>
          <dd>{codigoInterno}</dd>
        </div>
        <div>
          <dt>Número de serie</dt>
          <dd>{numeroSerie}</dd>
        </div>
        <div>
          <dt>Categoría</dt>
          <dd>{categoria}</dd>
        </div>
        <div>
          <dt>Tarifa diaria</dt>
          <dd className="equipos-amount">{formatearLempiras(tarifaDiaria)}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>
            <EstadoBadge estado={estadoMostrado} />
          </dd>
        </div>
        <div>
          <dt>Ubicación declarada</dt>
          <dd>{ubicacionDeclarada}</dd>
        </div>
        <div>
          <dt>Registrado el</dt>
          <dd>{formatDate(creadoEn)}</dd>
        </div>
      </dl>
      <div className="equipos-actions">
        <ButtonLink to={`/equipos/${id}/editar`}>Editar</ButtonLink>
      </div>
      <UbicacionDeclarada />
      {isAdmin ? (
        <BajaYReactivacion equipoId={id} nombre={nombre} estadoFisico={estadoFisico} />
      ) : null}
      <OrdenesDeMantenimiento equipoId={id} estadoFisico={estadoFisico} ordenes={ordenes} />
      <HistorialEstado historial={historial} />
    </div>
  )
}
