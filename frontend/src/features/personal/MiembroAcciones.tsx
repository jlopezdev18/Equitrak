import type { MiembroPersonal } from '@equitrak/shared'
import { Check, KeyRound } from 'lucide-react'
import { useState } from 'react'
import BotonDeAccion from './BotonDeAccion.tsx'
import type { PersonalSubmission } from './personal.ts'
import VisuallyHidden from '../../components/ui/VisuallyHidden.tsx'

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
        <BotonDeAccion
          name={name}
          preposition="para"
          busy={busy}
          variant="primary"
          // Se abre con un clic en «Contraseña temporal», que deja de existir.
          autoFocus
          onClick={() => {
            setStage('closed')
            onConfirm()
          }}
        >
          Generar <VisuallyHidden>contraseña temporal</VisuallyHidden>
        </BotonDeAccion>
        <BotonDeAccion
          name={name}
          preposition="para"
          busy={false}
          onClick={() => setStage('closed')}
        >
          Cancelar <VisuallyHidden>contraseña temporal</VisuallyHidden>
        </BotonDeAccion>
      </span>
    )
  }

  return (
    <BotonDeAccion
      name={name}
      preposition="para"
      busy={busy}
      autoFocus={stage === 'closed'}
      onClick={() => {
        if (!busy) setStage('confirming')
      }}
    >
      <KeyRound aria-hidden="true" />
      Contraseña temporal
    </BotonDeAccion>
  )
}

interface MiembroAccionesProps {
  miembro: MiembroPersonal
  busy: boolean
  onAction: (submission: PersonalSubmission) => void
}

/**
 * Acciones del admin sobre otro miembro, a la vista en su fila y con la que se
 * espera al final. Una cuenta pendiente se rechaza o se aprueba; una rechazada
 * solo se puede aprobar. Una aprobada y activa recibe una contraseña temporal o se
 * desactiva, y una inactiva se reactiva. El rol no se cambia: admins y empleados
 * son cuentas distintas (JOS-73). Las acciones nuevas se añaden aquí.
 */
export default function MiembroAcciones({ miembro, busy, onAction }: MiembroAccionesProps) {
  const { id, nombreCompleto: name, estadoCuenta, activo } = miembro

  if (estadoCuenta === 'pendiente') {
    return (
      <div className="personal-actions">
        {activo ? (
          <BotonDeAccion
            name={name}
            busy={busy}
            danger
            onClick={() => onAction({ intent: 'rechazar', id })}
          >
            Rechazar
          </BotonDeAccion>
        ) : null}
        <BotonDeAccion
          name={name}
          busy={busy}
          variant="primary"
          onClick={() => onAction({ intent: 'aprobar', id })}
        >
          <Check aria-hidden="true" />
          Aprobar
        </BotonDeAccion>
      </div>
    )
  }

  if (!activo) {
    return (
      <div className="personal-actions">
        <BotonDeAccion
          name={name}
          busy={busy}
          onClick={() => onAction({ intent: 'reactivar', id })}
        >
          Reactivar
        </BotonDeAccion>
      </div>
    )
  }

  return (
    <div className="personal-actions">
      <TemporaryPasswordAction
        name={name}
        busy={busy}
        onConfirm={() => onAction({ intent: 'contrasenaTemporal', id })}
      />
      <BotonDeAccion
        name={name}
        busy={busy}
        danger
        onClick={() => onAction({ intent: 'desactivar', id })}
      >
        Desactivar
      </BotonDeAccion>
    </div>
  )
}
