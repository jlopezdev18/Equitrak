import type { EstadoAlquiler } from '@equitrak/shared'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useFetcher } from 'react-router'
import type { ClientActionResult } from '../clientes/types.ts'
import './CancelarReserva.css'

interface CancelarReservaProps {
  alquilerId: number
  estado: EstadoAlquiler
  /** Cuántas líneas tiene el alquiler: todas se cancelan con él. */
  numeroDeLineas: number
}

/** Qué pasa con las líneas al cancelar, para el aviso de la confirmación. */
function consecuencia(numeroDeLineas: number): string {
  return numeroDeLineas === 1
    ? 'La línea del alquiler quedará cancelada y sus fechas, libres para otras reservas.'
    : `Las ${numeroDeLineas} líneas del alquiler quedarán canceladas y sus fechas, libres para otras reservas.`
}

/**
 * «Cancelar reserva» en el detalle del alquiler. Solo aparece mientras el
 * alquiler está reservado, porque uno con alguna línea entregada no se cancela
 * (ADR 0013), y pide una confirmación antes de enviarla. El aviso de la API y la
 * región viva quedan fuera de la condición: siguen visibles cuando el detalle se
 * vuelve a cargar con el alquiler cancelado, o entregado si la API lo rechazó.
 */
export default function CancelarReserva({
  alquilerId,
  estado,
  numeroDeLineas,
}: CancelarReservaProps) {
  const fetcher = useFetcher<ClientActionResult>()
  const [confirmando, setConfirmando] = useState(false)
  const cancelarRef = useRef<HTMLButtonElement>(null)
  const confirmarRef = useRef<HTMLButtonElement>(null)
  const result = fetcher.data
  const submitting = fetcher.state !== 'idle'

  /** Cambia entre «Cancelar reserva» y la confirmación, y lleva el foco al botón que aparece. */
  function mostrarConfirmacion(visible: boolean) {
    flushSync(() => setConfirmando(visible))
    const boton = visible ? confirmarRef : cancelarRef
    boton.current?.focus()
  }

  function confirmar() {
    void fetcher.submit(
      {},
      {
        method: 'post',
        action: `/alquileres/${alquilerId}/cancelacion`,
        encType: 'application/json',
      },
    )
  }

  return (
    <div className="alquileres-cancelacion">
      {estado === 'reservado' ? (
        confirmando ? (
          <div className="alquileres-confirm" role="group" aria-label="Confirmar la cancelación">
            <p>{consecuencia(numeroDeLineas)}</p>
            <div className="alquileres-actions">
              <button
                ref={confirmarRef}
                className="alquileres-button alquileres-button-danger"
                type="button"
                disabled={submitting}
                onClick={confirmar}
              >
                {submitting ? 'Cancelando…' : 'Confirmar cancelación'}
              </button>
              <button
                className="alquileres-button alquileres-button-secondary"
                type="button"
                disabled={submitting}
                onClick={() => mostrarConfirmacion(false)}
              >
                Mantener reserva
              </button>
            </div>
          </div>
        ) : (
          <div className="alquileres-actions">
            <button
              ref={cancelarRef}
              className="alquileres-button alquileres-button-danger"
              type="button"
              onClick={() => mostrarConfirmacion(true)}
            >
              Cancelar reserva
            </button>
          </div>
        )
      ) : null}
      {result?.type === 'error' ? (
        <p className="alquileres-message" role="alert">
          {result.message}
        </p>
      ) : null}
      <p className="alquileres-status" role="status">
        {result?.type === 'success' ? result.message : null}
      </p>
    </div>
  )
}
