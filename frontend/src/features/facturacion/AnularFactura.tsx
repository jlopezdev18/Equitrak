import { zodResolver } from '@hookform/resolvers/zod'
import { anulacionSchema, type DatosAnulacion, type ValoresAnulacion } from '@equitrak/shared'
import { useId, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useForm } from 'react-hook-form'
import { useFetcher } from 'react-router'
import { toFieldErrors } from '../catalogo/equipos/errores-del-servidor.ts'
import type { ClientActionResult } from '../clientes/types.ts'
import './anulacion.css'

interface AnularFacturaProps {
  facturaId: number
  /** Número con su formato, como `"EQ-000123"`, para el aviso de la confirmación. */
  numero: string
  anulada: boolean
}

/**
 * «Anular factura» en el detalle, solo para el admin (lo decide la página).
 * Pide una confirmación con el motivo antes de enviarla. El aviso de la API y la
 * región viva quedan fuera de la condición: siguen visibles cuando el detalle se
 * vuelve a cargar con la factura anulada.
 */
export default function AnularFactura({ facturaId, numero, anulada }: AnularFacturaProps) {
  const fetcher = useFetcher<ClientActionResult>()
  const [confirmando, setConfirmando] = useState(false)
  const anularRef = useRef<HTMLButtonElement>(null)
  const motivoId = useId()
  const errorId = `${motivoId}-error`
  const result = fetcher.data
  const fieldErrors = result?.fieldErrors
  // react-hook-form aplica `errors` y enfoca su campo cada vez que cambia su referencia.
  const serverErrors = useMemo(() => toFieldErrors<ValoresAnulacion>(fieldErrors), [fieldErrors])
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<ValoresAnulacion, unknown, DatosAnulacion>({
    resolver: zodResolver(anulacionSchema),
    defaultValues: { motivo: '' },
    errors: serverErrors,
  })
  const error = errors.motivo?.message
  const submitting = fetcher.state !== 'idle'

  /** Abre la confirmación con el foco en el motivo, o la cierra con el foco en «Anular factura». */
  function mostrarConfirmacion(visible: boolean) {
    flushSync(() => setConfirmando(visible))
    if (visible) setFocus('motivo')
    else anularRef.current?.focus()
  }

  return (
    <div className="facturas-anulacion">
      {anulada ? null : confirmando ? (
        <form
          className="facturas-anulacion-confirm"
          aria-label="Confirmar la anulación"
          noValidate
          onSubmit={handleSubmit((datos) =>
            fetcher.submit(datos, {
              method: 'post',
              action: `/facturas/${facturaId}/anulacion`,
              encType: 'application/json',
            }),
          )}
        >
          <p>
            {`La factura ${numero} quedará anulada: conserva su número y sus datos, pero deja de contar en los ingresos. No se puede deshacer.`}
          </p>
          <div className="facturas-field">
            <label htmlFor={motivoId}>Motivo de la anulación</label>
            <textarea
              {...register('motivo')}
              id={motivoId}
              rows={3}
              maxLength={500}
              autoComplete="off"
              placeholder="Ej. Cliente equivocado…"
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={error ? errorId : undefined}
            />
            {error ? (
              <span id={errorId} className="facturas-field-error">
                {error}
              </span>
            ) : null}
          </div>
          {result?.type === 'error' ? (
            <div className="facturas-message" role="alert">
              {result.message}
            </div>
          ) : null}
          <div className="facturas-actions">
            <button
              className="facturas-button facturas-button-danger"
              type="submit"
              disabled={submitting}
            >
              {submitting ? 'Anulando…' : 'Confirmar anulación'}
            </button>
            <button
              className="facturas-button facturas-button-secondary"
              type="button"
              disabled={submitting}
              onClick={() => mostrarConfirmacion(false)}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="facturas-actions">
          <button
            ref={anularRef}
            className="facturas-button facturas-button-danger"
            type="button"
            onClick={() => mostrarConfirmacion(true)}
          >
            Anular factura
          </button>
        </div>
      )}
      <p className="facturas-status" role="status">
        {result?.type === 'success' ? result.message : null}
      </p>
    </div>
  )
}
