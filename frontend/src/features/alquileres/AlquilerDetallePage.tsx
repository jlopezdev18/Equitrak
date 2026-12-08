import { formatearLempiras } from '@equitrak/shared'
import { useId } from 'react'
import { Link, useLoaderData } from 'react-router'
import { formatDate } from '../clientes/format.ts'
import CancelarReserva from './CancelarReserva.tsx'
import Entregas from './Entregas.tsx'
import { estadoAlquilerLabels, estadoLineaLabels, formatearDia } from './formato.ts'
import type { alquilerLoader } from './loaders.ts'

export default function AlquilerDetallePage() {
  const { id, clienteId, cliente, obra, estado, registradoPor, creadoEn, lineas, total } =
    useLoaderData<typeof alquilerLoader>()
  const lineasId = useId()

  return (
    <div className="alquileres">
      <title>{`Alquiler n.º ${id} — Equitrak`}</title>
      <Link className="alquileres-back" to="/alquileres">
        Volver a alquileres
      </Link>
      <h1>Alquiler n.º {id}</h1>
      <dl className="alquileres-details">
        <div>
          <dt>Cliente</dt>
          <dd>
            <Link to={`/clientes/${clienteId}`}>{cliente}</Link>
          </dd>
        </div>
        <div>
          <dt>Obra</dt>
          <dd>{obra}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>
            <span className="alquileres-badge" data-estado={estado}>
              {estadoAlquilerLabels[estado]}
            </span>
          </dd>
        </div>
        <div>
          <dt>Registrado por</dt>
          <dd>{registradoPor}</dd>
        </div>
        <div>
          <dt>Registrado el</dt>
          <dd>{formatDate(creadoEn)}</dd>
        </div>
      </dl>
      <h2 id={lineasId}>Líneas del alquiler</h2>
      <div className="alquileres-table">
        <table aria-labelledby={lineasId}>
          <thead>
            <tr>
              <th scope="col">Equipo</th>
              <th scope="col">Desde</th>
              <th scope="col">Hasta</th>
              <th scope="col">Días</th>
              <th scope="col">Tarifa diaria</th>
              <th scope="col">Importe</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            {lineas.map((linea) => (
              <tr key={linea.id}>
                <td>
                  <Link to={`/equipos/${linea.equipoId}`}>
                    {`${linea.codigoInterno} · ${linea.equipo}`}
                  </Link>
                </td>
                <td className="alquileres-nowrap">{formatearDia(linea.fechaInicio)}</td>
                <td className="alquileres-nowrap">{formatearDia(linea.fechaFin)}</td>
                <td className="alquileres-number">{linea.dias}</td>
                <td className="alquileres-number">{formatearLempiras(linea.tarifaDiaria)}</td>
                <td className="alquileres-number">{formatearLempiras(linea.importe)}</td>
                <td>{estadoLineaLabels[linea.estado]}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={5}>
                Total estimado
              </th>
              <td className="alquileres-number">{formatearLempiras(total)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      {estado === 'cancelado' ? null : <Entregas alquilerId={id} lineas={lineas} />}
      <CancelarReserva alquilerId={id} estado={estado} numeroDeLineas={lineas.length} />
    </div>
  )
}
