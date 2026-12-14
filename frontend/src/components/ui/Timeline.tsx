import type { ComponentPropsWithRef, ReactNode } from 'react'
import type { BadgeTone } from './Badge.tsx'
import { classNames } from './classNames.ts'
import './Timeline.css'

/**
 * Línea de tiempo: una lista ordenada (`ol`) de cambios, del más reciente al
 * más antiguo. Nómbrela con `aria-labelledby` apuntando al título de su sección.
 */
export default function Timeline({ className, ...props }: ComponentPropsWithRef<'ol'>) {
  return <ol className={classNames('ui-timeline', className)} {...props} />
}

interface TimelineItemProps {
  /** Tono del punto, con los mismos colores que los `Badge` de estado. */
  tone: BadgeTone
  /** Qué pasó, como el estado nuevo: «Alquilado». */
  title: ReactNode
  /** Fecha y hora en formato ISO, para `<time dateTime>`. */
  dateTime: string
  /** Fecha y hora como la lee el personal: «10 dic 2026, 8:05 a. m.». */
  time: string
  /** Quién hizo el cambio. */
  author?: string
  /** Detalles del cambio, como la ubicación y la nota. */
  children?: ReactNode
}

/** Un cambio de la línea de tiempo: punto de color, qué pasó, detalles, fecha y autor. */
export function TimelineItem({ tone, title, dateTime, time, author, children }: TimelineItemProps) {
  return (
    <li className="ui-timeline-item" data-tone={tone}>
      <span className="ui-timeline-dot" aria-hidden="true" />
      <div className="ui-timeline-content">
        <span className="ui-timeline-title">{title}</span>
        {children ? <div className="ui-timeline-body">{children}</div> : null}
        <span className="ui-timeline-meta">
          <time dateTime={dateTime}>{time}</time>
          {author ? ` · por ${author}` : null}
        </span>
      </div>
    </li>
  )
}
