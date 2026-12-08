import type { DatosDevolucion, LineaDeAlquiler } from '@equitrak/shared'
import { useId } from 'react'
import { useFetcher } from 'react-router'
import type { DevolucionActionResult } from './devolucion.ts'
import { formatearDia } from './formato.ts'
import RegistrarDevolucion from './RegistrarDevolucion.tsx'
import './devoluciones.css'

interface DevolucionesProps {
  alquilerId: number
  lineas: readonly LineaDeAlquiler[]
}

/**
 * Las líneas entregadas del alquiler, cada una con «Registrar devolución». Como
 * «Entregas», va fuera de la tabla de líneas y tiene el fetcher y la región viva,
 * así que el aviso se anuncia aunque la línea devuelta deje de estar en la lista.
 */
export default function Devoluciones({ alquilerId, lineas }: DevolucionesProps) {
  const fetcher = useFetcher<DevolucionActionResult>()
  const headingId = useId()
  const entregadas = lineas.filter(({ estado }) => estado === 'entregada')
  const resultado = fetcher.data
  const enviando = fetcher.state !== 'idle'

  function devolver(lineaId: number, datos: DatosDevolucion) {
    return fetcher.submit(datos, {
      method: 'post',
      action: `/alquileres/${alquilerId}/lineas/${lineaId}/devolucion`,
      encType: 'application/json',
    })
  }

  return (
    <section className="alquileres-devoluciones" aria-labelledby={headingId}>
      <h2 id={headingId}>Devoluciones</h2>
      {entregadas.length > 0 ? (
        <ul className="alquileres-devoluciones-lista">
          {entregadas.map((linea) => {
            const equipo = `${linea.codigoInterno} · ${linea.equipo}`
            return (
              <li key={linea.id} className="alquileres-devolucion">
                <p className="alquileres-devolucion-linea">
                  <span className="alquileres-devolucion-equipo">{equipo}</span>
                  <span className="alquileres-devolucion-fechas">
                    {`${formatearDia(linea.fechaInicio)} – ${formatearDia(linea.fechaFin)}`}
                  </span>
                </p>
                <RegistrarDevolucion
                  equipo={equipo}
                  linea={linea}
                  enviando={enviando}
                  error={
                    resultado?.type === 'error' && resultado.lineaId === linea.id
                      ? resultado.message
                      : undefined
                  }
                  onConfirmar={(datos) => devolver(linea.id, datos)}
                />
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="alquileres-hint">No quedan equipos en la obra.</p>
      )}
      <p className="alquileres-status" role="status">
        {resultado?.type === 'success' ? resultado.message : null}
      </p>
    </section>
  )
}
