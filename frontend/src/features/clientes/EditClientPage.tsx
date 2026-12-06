import { useLoaderData } from 'react-router'
import ClientForm from './ClientForm.tsx'
import type { clientLoader } from './loaders.ts'

export default function EditClientPage() {
  const { id, nombre, tipo, documento, telefono, direccion } = useLoaderData<typeof clientLoader>()

  return (
    <div className="clientes">
      <title>{`Editar ${nombre} — Equitrak`}</title>
      <h1>Editar cliente</h1>
      <p>{nombre}</p>
      <ClientForm
        defaultValues={{ nombre, tipo, documento, telefono, direccion }}
        submitLabel="Guardar cambios"
        cancelTo={`/clientes/${id}`}
      />
    </div>
  )
}
