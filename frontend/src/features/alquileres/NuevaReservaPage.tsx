import { useLoaderData } from 'react-router'
import type { opcionesLoader } from './loaders.ts'
import ReservaForm from './ReservaForm.tsx'
import PageHeader from '../../components/ui/PageHeader.tsx'

/** Reserva de uno o más equipos para un cliente activo. */
export default function NuevaReservaPage() {
  const { clientes, equipos } = useLoaderData<typeof opcionesLoader>()

  return (
    <div className="alquileres">
      <title>Nueva reserva — Equitrak</title>
      <PageHeader
        title="Nueva reserva"
        description="Las fechas son días completos en Tegucigalpa, ambos incluidos. Cada línea guarda la tarifa diaria vigente de su equipo."
        breadcrumbs={[{ label: 'Alquileres', to: '/alquileres' }, { label: 'Nueva reserva' }]}
      />
      <ReservaForm clientes={clientes} equipos={equipos} />
    </div>
  )
}
