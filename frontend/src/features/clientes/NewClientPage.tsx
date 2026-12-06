import type { ValoresCliente } from '@equitrak/shared'
import ClientForm from './ClientForm.tsx'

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
      <h1>Nuevo cliente</h1>
      <ClientForm
        defaultValues={emptyClient}
        submitLabel="Registrar cliente"
        cancelTo="/clientes"
      />
    </div>
  )
}
