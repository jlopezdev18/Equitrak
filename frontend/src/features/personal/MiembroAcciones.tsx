import type { MiembroPersonal } from '@equitrak/shared'
import { useState, type ReactNode } from 'react'
import type { PersonalSubmission } from './personal.ts'

interface ActionButtonProps {
  /** Nombre del miembro: completa el nombre accesible, como «Aprobar a Carla Mejía». */
  name: string
  /** Lo que une la acción con el nombre: «Aprobar a…», «Contraseña temporal para…». */
  preposition?: 'a' | 'para'
  busy: boolean
  primary?: boolean
  autoFocus?: boolean
  onClick: () => void
  children: ReactNode
}

/**
 * Botón de una acción sobre un miembro. Mientras otra acción está en curso no se
 * desactiva, para no perder el foco, pero lo indica con `aria-disabled`.
 */
function ActionButton({
  name,
  preposition = 'a',
  busy,
  primary = false,
  autoFocus = false,
  onClick,
  children,
}: ActionButtonProps) {
  return (
    <button
      className={primary ? 'personal-button personal-button-primary' : 'personal-button'}
      type="button"
      aria-disabled={busy || undefined}
      autoFocus={autoFocus}
      onClick={onClick}
    >
      {children}{' '}
      <span className="visually-hidden">
        {preposition} {name}
      </span>
    </button>
  )
}

interface TemporaryPasswordActionProps {
  name: string
  busy: boolean
  onConfirm: () => void
}

/**
 * «Contraseña temporal» pide confirmación antes de generarla, porque no se puede
 * deshacer: reemplaza la contraseña del miembro y cierra sus sesiones (ADR 0006).
 * Al confirmar o cancelar, el foco vuelve al botón.
 */
function TemporaryPasswordAction({ name, busy, onConfirm }: TemporaryPasswordActionProps) {
  const [stage, setStage] = useState<'initial' | 'confirming' | 'closed'>('initial')

  if (stage === 'confirming') {
    return (
      <span className="personal-confirm">
        <span>¿Generar una contraseña temporal? Se cerrarán sus sesiones.</span>
        <ActionButton
          name={name}
          preposition="para"
          busy={busy}
          primary
          // Se abre con un clic en «Contraseña temporal», que deja de existir.
          autoFocus
          onClick={() => {
            setStage('closed')
            onConfirm()
          }}
        >
          Generar <span className="visually-hidden">contraseña temporal</span>
        </ActionButton>
        <ActionButton
          name={name}
          preposition="para"
          busy={false}
          onClick={() => setStage('closed')}
        >
          Cancelar <span className="visually-hidden">contraseña temporal</span>
        </ActionButton>
      </span>
    )
  }

  return (
    <ActionButton
      name={name}
      preposition="para"
      busy={busy}
      autoFocus={stage === 'closed'}
      onClick={() => {
        if (!busy) setStage('confirming')
      }}
    >
      Contraseña temporal
    </ActionButton>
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
 * desactiva o reactiva, y si está activa recibe una contraseña temporal. Las
 * acciones nuevas se añaden aquí.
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
      {activo ? (
        <TemporaryPasswordAction
          name={name}
          busy={busy}
          onConfirm={() => onAction({ intent: 'contrasenaTemporal', id })}
        />
      ) : null}
    </div>
  )
}
