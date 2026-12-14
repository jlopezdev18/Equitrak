import { useLoaderData } from 'react-router'
import ClientForm from './ClientForm.tsx'
import type { clientLoader } from './loaders.ts'
import PageHeader from '../../components/ui/PageHeader.tsx'

export default function EditClientPage() {
  const { id, nombre, tipo, documento, telefono, direccion } = useLoaderData<typeof clientLoader>()

  return (
    <div className="clientes">
      <title>{`Editar ${nombre} — Equitrak`}</title>
      <PageHeader
        title="Editar cliente"
        description={nombre}
        breadcrumbs={[
          { label: 'Clientes', to: '/clientes' },
          { label: nombre, to: `/clientes/${id}` },
          { label: 'Editar' },
        ]}
      />
      <ClientForm
        defaultValues={{ nombre, tipo, documento, telefono, direccion }}
        submitLabel="Guardar cambios"
        cancelTo={`/clientes/${id}`}
      />
    </div>
  )
}
