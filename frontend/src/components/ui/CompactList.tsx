import type { ComponentPropsWithRef, ReactNode } from 'react'
import { classNames } from './classNames.ts'
import './CompactList.css'

/**
 * Lista compacta de registros relacionados, como las órdenes de un equipo o los
 * alquileres de un cliente. Nómbrela con `aria-labelledby` apuntando al título
 * de su sección.
 */
export default function CompactList({ className, ...props }: ComponentPropsWithRef<'ul'>) {
  return <ul className={classNames('ui-compact-list', className)} {...props} />
}

interface CompactListItemProps {
  /** El nombre del registro, normalmente un enlace a su detalle. */
  title: ReactNode
  /** Lo que va a la derecha: su estado o su importe. */
  aside?: ReactNode
  /** Una o dos líneas de detalle, como la descripción y las fechas. */
  children?: ReactNode
}

/** Un registro de la lista compacta: título, detalles y, a la derecha, su estado. */
export function CompactListItem({ title, aside, children }: CompactListItemProps) {
  return (
    <li className="ui-compact-list-item">
      <div className="ui-compact-list-main">
        <span className="ui-compact-list-title">{title}</span>
        {children ? <div className="ui-compact-list-details">{children}</div> : null}
      </div>
      {aside ? <div className="ui-compact-list-aside">{aside}</div> : null}
    </li>
  )
}
