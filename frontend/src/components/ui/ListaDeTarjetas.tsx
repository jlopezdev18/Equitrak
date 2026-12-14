import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, type To } from 'react-router'
import './ListaDeTarjetas.css'

interface ListaDeTarjetasProps {
  /** Nombre de la lista, p. ej. «Equipos». */
  etiqueta: string
  /** Las `TarjetaDeLista`. */
  children: ReactNode
}

/**
 * Lista de registros como tarjetas, para el teléfono: la alternativa a `Tabla`
 * en las listas que lo necesitan (con `usePantallaEstrecha`).
 */
export default function ListaDeTarjetas({ etiqueta, children }: ListaDeTarjetasProps) {
  return (
    <ul className="ui-list-cards" aria-label={etiqueta}>
      {children}
    </ul>
  )
}

interface TarjetaDeListaProps {
  /** El detalle del registro: el mismo destino que el enlace de la tabla. */
  to: To
  /** El nombre o número del registro; es el texto del enlace. */
  titulo: ReactNode
  /** Iniciales o un icono, decorativo. */
  marca?: ReactNode
  /** Una línea debajo del título, como «EXC-001 · Excavadoras». */
  detalle?: ReactNode
  /** El badge del estado. */
  estado: ReactNode
  /** El importe, alineado a la derecha. */
  monto?: ReactNode
}

/**
 * Tarjeta de un registro. Toda la tarjeta abre el detalle, pero el enlace es
 * solo el título: así su nombre accesible es el mismo que en la tabla.
 */
export function TarjetaDeLista({ to, titulo, marca, detalle, estado, monto }: TarjetaDeListaProps) {
  return (
    <li className="ui-list-card">
      <div className="ui-list-card-head">
        {marca ? (
          <span className="ui-list-card-mark" aria-hidden="true">
            {marca}
          </span>
        ) : null}
        <span className="ui-list-card-text">
          <Link className="ui-list-card-link" to={to}>
            {titulo}
          </Link>
          {detalle ? <span className="ui-list-card-detail">{detalle}</span> : null}
        </span>
        <ChevronRight className="ui-list-card-chevron" aria-hidden="true" />
      </div>
      <div className="ui-list-card-foot">
        {estado}
        {monto ? <span className="ui-list-card-amount">{monto}</span> : null}
      </div>
    </li>
  )
}
