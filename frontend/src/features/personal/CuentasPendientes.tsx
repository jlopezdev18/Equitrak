import type { MiembroPersonal } from '@equitrak/shared'
import { Check, UserRoundPlus } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router'
import BotonDeAccion from './BotonDeAccion.tsx'
import type { PersonalSubmission } from './personal.ts'
import Card from '../../components/ui/Card.tsx'
import { iniciales } from '../../components/ui/iniciales.ts'

function titleOf(count: number): string {
  return count === 1 ? '1 cuenta espera su aprobación' : `${count} cuentas esperan su aprobación`
}

interface CuentasPendientesProps {
  /** Las cuentas pendientes sin rechazar de la página cargada; con ninguna, no se muestra. */
  miembros: MiembroPersonal[]
  /**
   * La lista tiene más páginas, que pueden traer otras pendientes: el bloque
   * enlaza a la pestaña «Pendientes» para verlas todas.
   */
  hasMorePages: boolean
  busy: boolean
  onAction: (submission: PersonalSubmission) => void
}

/**
 * Bloque destacado sobre la lista con las cuentas creadas desde el registro que
 * esperan aprobación, cada una con «Rechazar» y «Aprobar» (JOS-81).
 */
export default function CuentasPendientes({
  miembros,
  hasMorePages,
  busy,
  onAction,
}: CuentasPendientesProps) {
  const titleId = useId()
  if (miembros.length === 0) return null

  return (
    <Card className="personal-pending" aria-labelledby={titleId}>
      <div className="personal-pending-header">
        <span className="personal-pending-icon" aria-hidden="true">
          <UserRoundPlus />
        </span>
        <h2 id={titleId}>{titleOf(miembros.length)}</h2>
      </div>
      <ul className="personal-pending-list">
        {miembros.map(({ id, nombreCompleto: name, correo }) => (
          <li key={id} className="personal-pending-item">
            <span className="personal-pending-mark" aria-hidden="true">
              {iniciales(name)}
            </span>
            {/* span y no p: los párrafos del layout traen su propio margen. */}
            <span className="personal-pending-text">
              <span className="personal-pending-name">{name}</span>{' '}
              <span className="personal-pending-email">{correo ?? 'Sin correo'}</span>
            </span>
            <div className="personal-pending-actions">
              <BotonDeAccion
                name={name}
                busy={busy}
                variant="ghost"
                danger
                onClick={() => onAction({ intent: 'rechazar', id })}
              >
                Rechazar
              </BotonDeAccion>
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
          </li>
        ))}
      </ul>
      {hasMorePages ? (
        <Link className="personal-pending-more" to="/personal?estado=pendiente">
          Ver todas las cuentas pendientes
        </Link>
      ) : null}
    </Card>
  )
}
