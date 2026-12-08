import type { LineaDelDashboard } from '@equitrak/shared'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface LineaResumidaProps {
  linea: LineaDelDashboard
  /** Lo que se añade debajo de los datos, como los días de atraso. */
  children?: ReactNode
}

/** Línea de alquiler en una lista del dashboard, enlazada al detalle de su alquiler. */
export default function LineaResumida({ linea, children }: LineaResumidaProps) {
  const { alquilerId, cliente, codigoInterno, equipo, obra } = linea

  return (
    <li className="dashboard-item">
      <Link className="dashboard-item-link" to={`/alquileres/${alquilerId}`}>
        {`Alquiler n.º ${alquilerId}`}
      </Link>
      <dl className="dashboard-item-datos">
        <div>
          <dt>Cliente</dt>
          <dd>{cliente}</dd>
        </div>
        <div>
          <dt>Equipo</dt>
          <dd>{`${codigoInterno} · ${equipo}`}</dd>
        </div>
        <div>
          <dt>Obra</dt>
          <dd>{obra}</dd>
        </div>
      </dl>
      {children}
    </li>
  )
}
