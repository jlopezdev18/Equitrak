import type { MiembroPersonal } from '@equitrak/shared'
import MiembroAcciones from './MiembroAcciones.tsx'
import type { PersonalSubmission } from './personal.ts'

const roleLabels: Record<MiembroPersonal['rol'], string> = {
  admin: 'Admin',
  empleado: 'Empleado',
}

/** Estado de la cuenta que ve el admin, con el tono de su etiqueta. */
function statusOf({ estadoCuenta, activo }: MiembroPersonal) {
  if (estadoCuenta === 'pendiente') {
    return activo
      ? { label: 'Pendiente', tone: 'pending' }
      : { label: 'Rechazada', tone: 'inactive' }
  }
  return activo ? { label: 'Activa', tone: 'active' } : { label: 'Inactiva', tone: 'inactive' }
}

interface MiembroFilaProps {
  miembro: MiembroPersonal
  /** La fila de la propia cuenta no tiene acciones: un admin no se desactiva ni se quita el rol. */
  isCurrentAccount: boolean
  busy: boolean
  onAction: (submission: PersonalSubmission) => void
}

export default function MiembroFila({
  miembro,
  isCurrentAccount,
  busy,
  onAction,
}: MiembroFilaProps) {
  const { nombreCompleto, correo, telefono, rol } = miembro
  const status = statusOf(miembro)

  return (
    <tr>
      <td>{nombreCompleto}</td>
      <td>{correo ?? <span className="personal-muted">Sin correo</span>}</td>
      <td className="personal-nowrap">{telefono}</td>
      <td>{roleLabels[rol]}</td>
      <td>
        <span className="personal-badge" data-tone={status.tone}>
          {status.label}
        </span>
      </td>
      <td>
        {isCurrentAccount ? (
          <span className="personal-self">Su cuenta</span>
        ) : (
          <MiembroAcciones miembro={miembro} busy={busy} onAction={onAction} />
        )}
      </td>
    </tr>
  )
}
