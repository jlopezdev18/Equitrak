import { useLoaderData } from 'react-router'
import { useCurrentAccount } from '../auth/session.ts'
import AlquileresVencidos from './AlquileresVencidos.tsx'
import EquiposPorEstado from './EquiposPorEstado.tsx'
import type { dashboardLoader } from './loaders.ts'
import TrabajoDelDia from './TrabajoDelDia.tsx'

/**
 * Primera pantalla tras iniciar sesión: los equipos por estado, los alquileres
 * vencidos y las entregas y devoluciones previstas para hoy y mañana.
 */
export default function DashboardPage() {
  const { nombreCompleto, correo, telefono } = useCurrentAccount()
  const { equiposPorEstado, vencidos, hoy, manana } = useLoaderData<typeof dashboardLoader>()

  return (
    <div className="dashboard">
      <title>Dashboard — Equitrak</title>
      <h1>Dashboard</h1>
      <p className="dashboard-cuenta">
        Sesión iniciada como {nombreCompleto} ({correo ?? telefono}).
      </p>
      <EquiposPorEstado totales={equiposPorEstado} />
      <AlquileresVencidos vencidos={vencidos} />
      <div className="dashboard-dias">
        <TrabajoDelDia titulo="Hoy" trabajo={hoy} />
        <TrabajoDelDia titulo="Mañana" trabajo={manana} />
      </div>
    </div>
  )
}
