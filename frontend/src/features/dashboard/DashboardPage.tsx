import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useLoaderData } from 'react-router'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import PageHeader from '../../components/ui/PageHeader.tsx'
import { useCurrentAccount } from '../auth/session.ts'
import AccesosRapidos from './AccesosRapidos.tsx'
import Agenda from './Agenda.tsx'
import AlquileresVencidos from './AlquileresVencidos.tsx'
import Inventario from './Inventario.tsx'
import type { dashboardLoader } from './loaders.ts'
import { formatearFechaLarga, primerNombre, saludoSegunLaHora } from './saludo.ts'

/**
 * Primera pantalla tras iniciar sesión: el saludo con la fecha de hoy, el aviso
 * de alquileres vencidos, el inventario por estado, la agenda de hoy y mañana y
 * los accesos rápidos del rol.
 */
export default function DashboardPage() {
  const { nombreCompleto, rol } = useCurrentAccount()
  const { equiposPorEstado, vencidos, hoy, manana } = useLoaderData<typeof dashboardLoader>()
  // La hora de entrada a la vista: el saludo no cambia mientras se vuelve a renderizar.
  const [entrada] = useState(() => new Date())
  const saludo = `${saludoSegunLaHora(entrada)}, ${primerNombre(nombreCompleto)}`

  return (
    <div className="dashboard">
      <title>Dashboard — Equitrak</title>
      <PageHeader
        title={saludo}
        description={<time dateTime={hoy.fecha}>{formatearFechaLarga(hoy.fecha)}</time>}
      >
        <ButtonLink variant="accent" to="/alquileres/nuevo">
          <Plus aria-hidden />
          Nueva reserva
        </ButtonLink>
      </PageHeader>
      {vencidos.length > 0 ? <AlquileresVencidos vencidos={vencidos} /> : null}
      <Inventario totales={equiposPorEstado} />
      <div className="dashboard-columnas">
        <Agenda hoy={hoy} manana={manana} />
        <AccesosRapidos rol={rol} />
      </div>
    </div>
  )
}
