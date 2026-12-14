import { useLoaderData } from 'react-router'
import AperturaForm from './AperturaForm.tsx'
import type { opcionesOrdenLoader } from './loaders.ts'
import PageHeader from '../../components/ui/PageHeader.tsx'

/** Apertura de una orden de mantenimiento preventivo o correctivo sobre un equipo. */
export default function NuevaOrdenPage() {
  const { equipos, equipoId } = useLoaderData<typeof opcionesOrdenLoader>()

  return (
    <div className="mantenimiento">
      <title>Abrir orden de mantenimiento — Equitrak</title>
      <PageHeader
        title="Abrir orden de mantenimiento"
        breadcrumbs={[{ label: 'Mantenimiento', to: '/mantenimiento' }, { label: 'Abrir orden' }]}
      />
      <AperturaForm
        equipos={equipos}
        equipoId={equipoId}
        cancelTo={equipoId ? `/equipos/${equipoId}` : '/mantenimiento'}
      />
    </div>
  )
}
