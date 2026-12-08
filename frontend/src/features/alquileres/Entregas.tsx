import { hoyEnTegucigalpa, type LineaDeAlquiler } from '@equitrak/shared'
import { useId } from 'react'
import { useFetcher } from 'react-router'
import type { EntregaActionResult } from './entrega.ts'
import { formatearDia } from './formato.ts'
import RegistrarEntrega from './RegistrarEntrega.tsx'
import './entregas.css'

interface EntregasProps {
  alquilerId: number
  lineas: readonly LineaDeAlquiler[]
}

/**
 * Las líneas reservadas del alquiler, cada una con «Registrar entrega» desde su
 * día de inicio y, antes, el aviso de cuándo se puede entregar. Fuera de la tabla
 * de líneas, para que el botón no quede oculto al desplazarla en pantallas
 * estrechas. La sección tiene el fetcher y la región viva, así que el aviso de
 * la entrega se anuncia aunque su línea deje de estar en la lista.
 */
export default function Entregas({ alquilerId, lineas }: EntregasProps) {
  const fetcher = useFetcher<EntregaActionResult>()
  const headingId = useId()
  const hoy = hoyEnTegucigalpa()
  const reservadas = lineas.filter(({ estado }) => estado === 'reservada')
  const resultado = fetcher.data
  const enviando = fetcher.state !== 'idle'

  function entregar(lineaId: number) {
    return fetcher.submit(
      {},
      {
        method: 'post',
        action: `/alquileres/${alquilerId}/lineas/${lineaId}/entrega`,
        encType: 'application/json',
      },
    )
  }

  return (
    <section className="alquileres-entregas" aria-labelledby={headingId}>
      <h2 id={headingId}>Entregas</h2>
      {reservadas.length > 0 ? (
        <ul className="alquileres-entregas-lista">
          {reservadas.map((linea) => {
            const equipo = `${linea.codigoInterno} · ${linea.equipo}`
            return (
              <li key={linea.id} className="alquileres-entrega">
                <p className="alquileres-entrega-linea">
                  <span className="alquileres-entrega-equipo">{equipo}</span>
                  <span className="alquileres-entrega-fechas">
                    {`${formatearDia(linea.fechaInicio)} – ${formatearDia(linea.fechaFin)}`}
                  </span>
                </p>
                {linea.fechaInicio > hoy ? (
                  <p className="alquileres-hint">
                    Se entrega desde el {formatearDia(linea.fechaInicio)}.
                  </p>
                ) : (
                  <RegistrarEntrega
                    equipo={equipo}
                    enviando={enviando}
                    error={
                      resultado?.type === 'error' && resultado.lineaId === linea.id
                        ? resultado.message
                        : undefined
                    }
                    onConfirmar={() => entregar(linea.id)}
                  />
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="alquileres-hint">No quedan líneas por entregar.</p>
      )}
      <p className="alquileres-status" role="status">
        {resultado?.type === 'success' ? resultado.message : null}
      </p>
    </section>
  )
}
