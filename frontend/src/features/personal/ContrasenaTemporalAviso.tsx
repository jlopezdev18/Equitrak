import { useId, useState } from 'react'
import type { TemporaryPassword } from './personal.ts'

interface ContrasenaTemporalAvisoProps {
  temporaryPassword: TemporaryPassword
  onHide: () => void
}

/**
 * Muestra una sola vez la contraseña temporal que devolvió la API (ADR 0006). No
 * se guarda en ningún sitio: al ocultarla o salir de la vista, se pierde.
 */
export default function ContrasenaTemporalAviso({
  temporaryPassword: { memberName, password },
  onHide,
}: ContrasenaTemporalAvisoProps) {
  const titleId = useId()
  const [copyStatus, setCopyStatus] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(password)
      setCopyStatus('Contraseña copiada.')
    } catch {
      setCopyStatus('No se pudo copiar. Selecciónela y cópiela a mano.')
    }
  }

  return (
    <section className="personal-temporary" aria-labelledby={titleId}>
      <h2 id={titleId}>Contraseña temporal de {memberName}</h2>
      <p>
        Compártala con {memberName} por un canal seguro. No se volverá a mostrar. Al iniciar sesión
        con ella, deberá elegir una contraseña nueva.
      </p>
      <p className="personal-temporary-value">
        <code translate="no">{password}</code>
      </p>
      <div className="personal-actions">
        <button
          className="personal-button personal-button-primary"
          type="button"
          // Aparece al terminar la acción: el foco pasa a lo siguiente que hará el admin.
          autoFocus
          onClick={copy}
        >
          Copiar contraseña
        </button>
        <button className="personal-button" type="button" onClick={onHide}>
          Ocultar
        </button>
      </div>
      <p className="personal-temporary-status" role="status">
        {copyStatus}
      </p>
    </section>
  )
}
