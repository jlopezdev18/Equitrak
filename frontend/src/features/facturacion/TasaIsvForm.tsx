import { zodResolver } from '@hookform/resolvers/zod'
import {
  porcentajeDeTasa,
  tasaIsvSchema,
  type DatosTasaIsv,
  type ValoresTasaIsv,
} from '@equitrak/shared'
import { useId, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import type { FetcherWithComponents } from 'react-router'
import { toFieldErrors } from '../catalogo/equipos/errores-del-servidor.ts'
import type { ClientActionResult } from '../clientes/types.ts'
import Button from '../../components/ui/Button.tsx'

interface TasaIsvFormProps {
  /** Fetcher de la página: su aviso se anuncia en la región viva de la página. */
  fetcher: FetcherWithComponents<ClientActionResult>
  /** Tasa vigente, con la que empieza el campo. */
  tasa: string
  labelledBy: string
}

/**
 * Nueva tasa de ISV, escrita como porcentaje (`15` o `15.5`) y enviada a la
 * action sin navegar. Envía el porcentaje ya validado y sin espacios.
 */
export default function TasaIsvForm({ fetcher, tasa, labelledBy }: TasaIsvFormProps) {
  const result = fetcher.data
  const fieldErrors = result?.fieldErrors
  // react-hook-form aplica `errors` y enfoca su campo cada vez que cambia su referencia.
  const serverErrors = useMemo(() => toFieldErrors<ValoresTasaIsv>(fieldErrors), [fieldErrors])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresTasaIsv, unknown, DatosTasaIsv>({
    resolver: zodResolver(tasaIsvSchema),
    defaultValues: { porcentaje: porcentajeDeTasa(tasa) },
    errors: serverErrors,
  })
  const inputId = useId()
  const errorId = `${inputId}-error`
  const error = errors.porcentaje?.message
  const submitting = fetcher.state !== 'idle'

  return (
    <form
      className="facturas-form"
      aria-labelledby={labelledBy}
      noValidate
      onSubmit={handleSubmit((datos) =>
        fetcher.submit(
          { porcentaje: porcentajeDeTasa(datos.tasa) },
          { method: 'post', encType: 'application/json' },
        ),
      )}
    >
      <div className="facturas-field">
        <label htmlFor={inputId}>Nueva tasa (%)</label>
        <input
          {...register('porcentaje')}
          id={inputId}
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          placeholder="Ej. 15…"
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
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Guardando…' : 'Guardar tasa'}
        </Button>
      </div>
    </form>
  )
}
