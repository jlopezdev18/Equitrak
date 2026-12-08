import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'

interface RegistrarEntregaProps {
  /** Código y nombre del equipo de la línea, para nombrar sus botones. */
  equipo: string
  enviando: boolean
  /** Aviso del último intento de entregar esta línea, si la API lo rechazó. */
  error?: string
  onConfirmar: () => void
}

/**
 * «Registrar entrega» de una línea reservada. Pide confirmación antes de enviarla,
 * porque el equipo pasa a alquilado y solo vuelve con la devolución. Al abrir o
 * cancelar la confirmación, el foco pasa al botón que aparece.
 */
export default function RegistrarEntrega({
  equipo,
  enviando,
  error,
  onConfirmar,
}: RegistrarEntregaProps) {
  const [confirmando, setConfirmando] = useState(false)
  const confirmarRef = useRef<HTMLButtonElement>(null)
  const registrarRef = useRef<HTMLButtonElement>(null)

  function mostrarConfirmacion(visible: boolean) {
    flushSync(() => setConfirmando(visible))
    const boton = visible ? confirmarRef : registrarRef
    boton.current?.focus()
  }

  return (
    <>
      {confirmando ? (
        <div
          className="alquileres-confirm"
          role="group"
          aria-label={`Confirmar la entrega de ${equipo}`}
        >
          <p>El equipo pasará a alquilado en la obra.</p>
          <div className="alquileres-actions">
            <button
              ref={confirmarRef}
              className="alquileres-button"
              type="button"
              disabled={enviando}
              onClick={onConfirmar}
            >
              {enviando ? 'Registrando…' : 'Confirmar entrega'}
            </button>
            <button
              className="alquileres-button alquileres-button-secondary"
              type="button"
              disabled={enviando}
              onClick={() => mostrarConfirmacion(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button
          ref={registrarRef}
          className="alquileres-button"
          type="button"
          onClick={() => mostrarConfirmacion(true)}
        >
          Registrar entrega <span className="alquileres-visually-hidden">de {equipo}</span>
        </button>
      )}
      {error ? (
        <p className="alquileres-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  )
}
