import type { LineaDelDashboard } from '@equitrak/shared'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface LineaResumidaProps {
  linea: LineaDelDashboard
  /** La etiqueta de la línea, como los días de atraso o «Entrega». */
  children: ReactNode
}

/**
 * Línea de alquiler en una lista compacta del dashboard, enlazada al detalle de
 * su alquiler, con su etiqueta a la derecha. Los nombres de los datos solo los
 * leen los lectores de pantalla.
 */
export default function LineaResumida({ linea, children }: LineaResumidaProps) {
  const { alquilerId, cliente, codigoInterno, equipo, obra } = linea

  return (
    <li className="dashboard-linea">
      <div className="dashboard-linea-texto">
        <Link className="dashboard-linea-link" to={`/alquileres/${alquilerId}`}>
          {`Alquiler n.º ${alquilerId}`}
        </Link>
        <dl className="dashboard-linea-datos">
          <div>
            <dt className="visually-hidden">Cliente</dt>
            <dd>{cliente}</dd>
          </div>
          <div>
            <dt className="visually-hidden">Equipo</dt>
            <dd>{`${codigoInterno} · ${equipo}`}</dd>
          </div>
          <div>
            <dt className="visually-hidden">Obra</dt>
            <dd>{obra}</dd>
          </div>
        </dl>
      </div>
      <div className="dashboard-linea-etiqueta">{children}</div>
    </li>
  )
}
