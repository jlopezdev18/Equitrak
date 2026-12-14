import type { MiembroPersonal } from '@equitrak/shared'
import Badge, { type BadgeTone } from '../../components/ui/Badge.tsx'
import { iniciales } from '../../components/ui/iniciales.ts'
import { CeldaPrincipal } from '../../components/ui/Tabla.tsx'
import VisuallyHidden from '../../components/ui/VisuallyHidden.tsx'
import MiembroAcciones from './MiembroAcciones.tsx'
import type { PersonalSubmission } from './personal.ts'

const roles: Record<MiembroPersonal['rol'], { label: string; tone: BadgeTone }> = {
  admin: { label: 'Admin', tone: 'brand' },
  empleado: { label: 'Empleado', tone: 'neutral' },
}

/** Estado de la cuenta que ve el admin, con el tono de su etiqueta. */
function statusOf({ estadoCuenta, activo }: MiembroPersonal): { label: string; tone: BadgeTone } {
  if (estadoCuenta === 'pendiente') {
    return activo ? { label: 'Pendiente', tone: 'accent' } : { label: 'Rechazada', tone: 'neutral' }
  }
  return activo ? { label: 'Activa', tone: 'success' } : { label: 'Inactiva', tone: 'neutral' }
}

interface MiembroFilaProps {
  miembro: MiembroPersonal
  /** La fila de la propia cuenta no tiene acciones: un admin no se desactiva a sí mismo. */
  isCurrentAccount: boolean
  busy: boolean
  onAction: (submission: PersonalSubmission) => void
}

/**
 * Fila de un miembro: sus iniciales, su nombre con el correo debajo (o «Sin
 * correo»), su teléfono, su rol, el estado de su cuenta y sus acciones.
 */
export default function MiembroFila({
  miembro,
  isCurrentAccount,
  busy,
  onAction,
}: MiembroFilaProps) {
  const { nombreCompleto, correo, telefono, rol, activo } = miembro
  const role = roles[rol]
  const status = statusOf(miembro)

  return (
    <tr className={activo ? undefined : 'personal-row-inactive'}>
      <CeldaPrincipal marca={iniciales(nombreCompleto)} codigo={correo ?? 'Sin correo'}>
        <span className="personal-member-name">
          {nombreCompleto}
          {isCurrentAccount ? (
            <>
              {' '}
              <span className="personal-self">Su cuenta</span>
            </>
          ) : null}
        </span>
      </CeldaPrincipal>
      <td className="ui-table-nowrap">{telefono}</td>
      <td className="personal-role">
        <Badge tone={role.tone}>{role.label}</Badge>
      </td>
      <td>
        <Badge tone={status.tone}>{status.label}</Badge>
      </td>
      <td className="personal-actions-cell">
        {isCurrentAccount ? (
          <>
            <span aria-hidden="true">—</span>
            <VisuallyHidden>Sin acciones</VisuallyHidden>
          </>
        ) : (
          <MiembroAcciones miembro={miembro} busy={busy} onAction={onAction} />
        )}
      </td>
    </tr>
  )
}
