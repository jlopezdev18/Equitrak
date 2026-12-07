import { Link, useLoaderData } from 'react-router'
import type { opcionesLoader } from './loaders.ts'
import ReservaForm from './ReservaForm.tsx'

/** Reserva de uno o más equipos para un cliente activo. */
export default function NuevaReservaPage() {
  const { clientes, equipos } = useLoaderData<typeof opcionesLoader>()

  return (
    <div className="alquileres">
      <title>Nueva reserva — Equitrak</title>
      <Link className="alquileres-back" to="/alquileres">
        Volver a alquileres
      </Link>
      <h1>Nueva reserva</h1>
      <p>
        Las fechas son días completos en Tegucigalpa, ambos incluidos. Cada línea guarda la tarifa
        diaria vigente de su equipo.
      </p>
      <ReservaForm clientes={clientes} equipos={equipos} />
    </div>
  )
}
