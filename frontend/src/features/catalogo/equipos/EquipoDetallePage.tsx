import { formatearLempiras } from '@equitrak/shared'
import { Pencil, Wrench } from 'lucide-react'
import { useLoaderData } from 'react-router'
import { useCurrentAccount } from '../../auth/session.ts'
import { formatDate } from '../../clientes/format.ts'
import { admiteOrden } from './admiteOrden.ts'
import BajaYReactivacion from './BajaYReactivacion.tsx'
import EstadoBadge from './EstadoBadge.tsx'
import HistorialEstado from './HistorialEstado.tsx'
import type { equipoLoader } from './loaders.ts'
import OrdenesDeMantenimiento from './OrdenesDeMantenimiento.tsx'
import UbicacionDeclarada from './UbicacionDeclarada.tsx'
import Breadcrumbs from '../../../components/ui/Breadcrumbs.tsx'
import ButtonLink from '../../../components/ui/ButtonLink.tsx'
import SummaryHeader, { SummaryFact } from '../../../components/ui/SummaryHeader.tsx'
import './detalle.css'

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
      <Breadcrumbs items={[{ label: 'Equipos', to: '/equipos' }, { label: nombre }]} />
      <SummaryHeader
        title={nombre}
        icon={<Wrench />}
        status={<EstadoBadge estado={estadoMostrado} />}
        subtitle={`${codigoInterno} · Registrado el ${formatDate(creadoEn)}`}
        actions={
          <>
            <ButtonLink variant="secondary" to={`/equipos/${id}/editar`}>
              <Pencil aria-hidden="true" />
              Editar
            </ButtonLink>
            {admiteOrden(estadoFisico, ordenes) ? (
              <ButtonLink variant="secondary" to={`/mantenimiento/nueva?equipo=${id}`}>
                <Wrench aria-hidden="true" />
                Abrir orden de mantenimiento
              </ButtonLink>
            ) : null}
          </>
        }
      >
        <SummaryFact label="Categoría">{categoria}</SummaryFact>
        <SummaryFact label="Número de serie">{numeroSerie}</SummaryFact>
        <SummaryFact label="Tarifa diaria">{formatearLempiras(tarifaDiaria)}</SummaryFact>
        <SummaryFact label="Ubicación declarada">{ubicacionDeclarada}</SummaryFact>
      </SummaryHeader>
      <div className="equipos-detalle">
        <HistorialEstado historial={historial} />
        <div className="equipos-detalle-lateral">
          <OrdenesDeMantenimiento ordenes={ordenes} />
          <UbicacionDeclarada />
          {isAdmin ? (
            <BajaYReactivacion equipoId={id} nombre={nombre} estadoFisico={estadoFisico} />
          ) : null}
        </div>
      </div>
    </div>
  )
}
