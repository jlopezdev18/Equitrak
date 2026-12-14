import type { ReactNode } from 'react'
import './SummaryHeader.css'

interface SummaryHeaderProps {
  /** Nombre del registro: es el `h1` de la vista. */
  title: string
  /** Estado del registro, como un `Badge`; se anuncia como «Estado». */
  status: ReactNode
  /** Un icono decorativo; se oculta a los lectores de pantalla. */
  icon?: ReactNode
  /** Una línea bajo el título, como «EXC-001 · Registrado el 1 de diciembre de 2026». */
  subtitle?: ReactNode
  /** Las acciones del registro, como «Editar». */
  actions?: ReactNode
  /** De 3 a 4 datos clave (`SummaryFact`). */
  children?: ReactNode
}

/**
 * Cabecera de resumen de una vista de detalle: el nombre, el estado, las
 * acciones y los datos clave del registro. El estado y los datos son una ficha
 * `dl`; el término «Estado» solo lo leen los lectores de pantalla.
 */
export default function SummaryHeader({
  title,
  status,
  icon,
  subtitle,
  actions,
  children,
}: SummaryHeaderProps) {
  return (
    <header className="ui-summary-header">
      <div className="ui-summary-header-top">
        {icon ? (
          <span className="ui-summary-header-icon" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <div className="ui-summary-header-text">
          <div className="ui-summary-header-title">
            <h1>{title}</h1>
            <dl className="ui-summary-header-status">
              <dt className="visually-hidden">Estado</dt>
              <dd>{status}</dd>
            </dl>
          </div>
          {subtitle ? <div className="ui-summary-header-subtitle">{subtitle}</div> : null}
        </div>
        {actions ? <div className="ui-summary-header-actions">{actions}</div> : null}
      </div>
      {children ? <dl className="ui-summary-header-facts">{children}</dl> : null}
    </header>
  )
}

interface SummaryFactProps {
  label: string
  children: ReactNode
}

/** Un dato clave de la cabecera de resumen: su término y su valor. */
export function SummaryFact({ label, children }: SummaryFactProps) {
  return (
    <div className="ui-summary-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}
