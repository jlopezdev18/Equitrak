import { Link, useLoaderData } from 'react-router'
import AperturaForm from './AperturaForm.tsx'
import type { opcionesOrdenLoader } from './loaders.ts'

/** Apertura de una orden de mantenimiento preventivo o correctivo sobre un equipo. */
export default function NuevaOrdenPage() {
  const { equipos, equipoId } = useLoaderData<typeof opcionesOrdenLoader>()

  return (
    <div className="mantenimiento">
      <title>Abrir orden de mantenimiento — Equitrak</title>
      <Link className="mantenimiento-back" to="/mantenimiento">
        Volver a mantenimiento
      </Link>
      <h1>Abrir orden de mantenimiento</h1>
      <AperturaForm equipos={equipos} equipoId={equipoId} />
    </div>
  )
}
