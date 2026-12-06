import type { MiembroPersonal } from '@equitrak/shared'
import type { ReactNode } from 'react'
import type { PersonalSubmission } from './personal.ts'

interface ActionButtonProps {
  /** Nombre del miembro: completa el nombre accesible, como «Aprobar a Carla Mejía». */
  name: string
  busy: boolean
  primary?: boolean
  onClick: () => void
  children: ReactNode
}

/**
 * Botón de una acción sobre un miembro. Mientras otra acción está en curso no se
 * desactiva, para no perder el foco, pero lo indica con `aria-disabled`.
 */
function ActionButton({ name, busy, primary = false, onClick, children }: ActionButtonProps) {
  return (
    <button
      className={primary ? 'personal-button personal-button-primary' : 'personal-button'}
      type="button"
      aria-disabled={busy || undefined}
      onClick={onClick}
    >
      {children} <span className="visually-hidden">a {name}</span>
    </button>
  )
}

interface MiembroAccionesProps {
  miembro: MiembroPersonal
  busy: boolean
  onAction: (submission: PersonalSubmission) => void
}

/**
 * Acciones del admin sobre otro miembro. Una cuenta pendiente se aprueba o se
 * rechaza; una rechazada solo se puede aprobar. Una aprobada cambia de rol y se
 * desactiva o reactiva. Las acciones nuevas, como la contraseña temporal, se
 * añaden aquí.
 */
export default function MiembroAcciones({ miembro, busy, onAction }: MiembroAccionesProps) {
  const { id, nombreCompleto: name, estadoCuenta, activo, rol } = miembro

  if (estadoCuenta === 'pendiente') {
    return (
      <div className="personal-actions">
        <ActionButton
          name={name}
          busy={busy}
          primary
          onClick={() => onAction({ intent: 'aprobar', id })}
        >
          Aprobar
        </ActionButton>
        {activo ? (
          <ActionButton
            name={name}
            busy={busy}
            onClick={() => onAction({ intent: 'rechazar', id })}
          >
            Rechazar
          </ActionButton>
        ) : null}
      </div>
    )
  }

  const otherRol = rol === 'admin' ? 'empleado' : 'admin'
  return (
    <div className="personal-actions">
      <ActionButton
        name={name}
        busy={busy}
        onClick={() => onAction({ intent: 'cambiarRol', id, rol: otherRol })}
      >
        {`Hacer ${otherRol}`}
      </ActionButton>
      <ActionButton
        name={name}
        busy={busy}
        onClick={() => onAction({ intent: activo ? 'desactivar' : 'reactivar', id })}
      >
        {activo ? 'Desactivar' : 'Reactivar'}
      </ActionButton>
    </div>
  )
}
