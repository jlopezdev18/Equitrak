import { useLoaderData } from 'react-router'
import { useCurrentAccount } from '../../auth/session.ts'
import EquipoForm from './EquipoForm.tsx'
import type { editarEquipoLoader } from './loaders.ts'
import PageHeader from '../../../components/ui/PageHeader.tsx'

/** Edición de un equipo. Solo el admin cambia la tarifa diaria; la API aplica la misma regla. */
export default function EditarEquipoPage() {
  const { equipo, categorias } = useLoaderData<typeof editarEquipoLoader>()
  const isAdmin = useCurrentAccount().rol === 'admin'
  const { id, categoriaId, codigoInterno, numeroSerie, nombre, tarifaDiaria } = equipo

  return (
    <div className="equipos">
      <title>{`Editar ${nombre} — Equitrak`}</title>
      <PageHeader
        title="Editar equipo"
        description={nombre}
        breadcrumbs={[
          { label: 'Equipos', to: '/equipos' },
          { label: nombre, to: `/equipos/${id}` },
          { label: 'Editar' },
        ]}
      />
      <EquipoForm
        defaultValues={{
          categoriaId: String(categoriaId),
          codigoInterno,
          numeroSerie,
          nombre,
          tarifaDiaria,
        }}
        categorias={categorias}
        submitLabel="Guardar cambios"
        cancelTo={`/equipos/${id}`}
        tarifaBloqueada={isAdmin ? undefined : 'Solo un admin puede cambiar la tarifa diaria.'}
      />
    </div>
  )
}
