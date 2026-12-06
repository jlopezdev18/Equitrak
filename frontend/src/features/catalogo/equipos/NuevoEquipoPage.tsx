import type { ValoresEquipo } from '@equitrak/shared'
import { useLoaderData } from 'react-router'
import EquipoForm from './EquipoForm.tsx'
import type { nuevoEquipoLoader } from './loaders.ts'

const emptyEquipo: ValoresEquipo = {
  categoriaId: '',
  codigoInterno: '',
  numeroSerie: '',
  nombre: '',
  tarifaDiaria: '',
}

/** Alta de un equipo. Cualquier miembro del personal fija su tarifa diaria inicial. */
export default function NuevoEquipoPage() {
  const { categorias } = useLoaderData<typeof nuevoEquipoLoader>()

  return (
    <div className="equipos">
      <title>Nuevo equipo — Equitrak</title>
      <h1>Nuevo equipo</h1>
      <p>El equipo queda disponible en la bodega.</p>
      <EquipoForm
        defaultValues={emptyEquipo}
        categorias={categorias}
        submitLabel="Registrar equipo"
        cancelTo="/equipos"
      />
    </div>
  )
}
