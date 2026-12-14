import type { ValoresCliente } from '@equitrak/shared'
import ClientForm from './ClientForm.tsx'
import PageHeader from '../../components/ui/PageHeader.tsx'

/** Un cliente nuevo es una persona salvo que se indique otra cosa. */
const emptyClient: ValoresCliente = {
  nombre: '',
  tipo: 'persona',
  documento: '',
  telefono: '',
  direccion: '',
}

export default function NewClientPage() {
  return (
    <div className="clientes">
      <title>Nuevo cliente — Equitrak</title>
      <PageHeader
        title="Nuevo cliente"
        breadcrumbs={[{ label: 'Clientes', to: '/clientes' }, { label: 'Nuevo cliente' }]}
      />
      <ClientForm
        defaultValues={emptyClient}
        submitLabel="Registrar cliente"
        cancelTo="/clientes"
      />
    </div>
  )
}
