import { zodResolver } from '@hookform/resolvers/zod'
import {
  formatearLempiras,
  metodosPago,
  pagoSchema,
  type DatosPago,
  type ValoresPago,
} from '@equitrak/shared'
import { useId, useMemo } from 'react'
import { useForm, type DefaultValues } from 'react-hook-form'
import type { FetcherWithComponents } from 'react-router'
import { toFieldErrors } from '../catalogo/equipos/errores-del-servidor.ts'
import type { ClientActionResult } from '../clientes/types.ts'
import { etiquetasDelMetodo } from './pago.ts'
import Button from '../../components/ui/Button.tsx'

interface RegistrarPagoProps {
  /** Fetcher de la sección: su aviso se anuncia en la región viva de la sección. */
  fetcher: FetcherWithComponents<ClientActionResult>
  facturaId: number
  /** Saldo pendiente, que el pago no puede superar. */
  saldo: string
}

/** Sin método elegido: quien recibe el pago debe indicarlo. */
const sinValores: DefaultValues<ValoresPago> = { monto: '' }

/**
 * Formulario «Registrar un pago»: el monto en lempiras y el método, validados
 * con `pagoSchema` y enviados a la action sin navegar. Envía el monto ya
 * normalizado (`1,000` → `1000.00`). Que no supere el saldo lo comprueba la API,
 * cuyo error aparece junto al monto.
 */
export default function RegistrarPago({ fetcher, facturaId, saldo }: RegistrarPagoProps) {
  const result = fetcher.data
  const fieldErrors = result?.fieldErrors
  // react-hook-form aplica `errors` y enfoca su campo cada vez que cambia su referencia.
  const serverErrors = useMemo(() => toFieldErrors<ValoresPago>(fieldErrors), [fieldErrors])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresPago, unknown, DatosPago>({
    resolver: zodResolver(pagoSchema),
    defaultValues: sinValores,
    errors: serverErrors,
  })
  const id = useId()
  const montoId = `${id}-monto`
  const montoAyudaId = `${id}-monto-ayuda`
  const montoErrorId = `${id}-monto-error`
  const metodoId = `${id}-metodo`
  const metodoErrorId = `${id}-metodo-error`
  const errorDeMonto = errors.monto?.message
  const errorDeMetodo = errors.metodo?.message
  const enviando = fetcher.state !== 'idle'

  return (
    <form
      className="facturas-form facturas-pago-form"
      aria-label="Registrar un pago"
      noValidate
      onSubmit={handleSubmit((datos) =>
        fetcher.submit(datos, {
          method: 'post',
          action: `/facturas/${facturaId}/pagos`,
          encType: 'application/json',
        }),
      )}
    >
      <div className="facturas-field">
        <label htmlFor={montoId}>Monto (L)</label>
        <input
          {...register('monto')}
          id={montoId}
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          placeholder="Ej. 1500.00…"
          aria-invalid={Boolean(errorDeMonto) || undefined}
          aria-describedby={errorDeMonto ? montoErrorId : montoAyudaId}
        />
        {errorDeMonto ? (
          <span id={montoErrorId} className="facturas-field-error">
            {errorDeMonto}
          </span>
        ) : (
          <span id={montoAyudaId} className="facturas-field-hint">
            {`Hasta ${formatearLempiras(saldo)}, el saldo pendiente.`}
          </span>
        )}
      </div>
      <fieldset
        className="facturas-metodo"
        role="radiogroup"
        aria-labelledby={metodoId}
        aria-invalid={Boolean(errorDeMetodo) || undefined}
        aria-describedby={errorDeMetodo ? metodoErrorId : undefined}
      >
        <legend id={metodoId}>Método de pago</legend>
        {metodosPago.map((metodo) => (
          <label key={metodo}>
            <input type="radio" value={metodo} {...register('metodo')} />
            {etiquetasDelMetodo[metodo]}
          </label>
        ))}
        {errorDeMetodo ? (
          <span id={metodoErrorId} className="facturas-field-error">
            {errorDeMetodo}
          </span>
        ) : null}
      </fieldset>
      {result?.type === 'error' ? (
        <div className="facturas-message" role="alert">
          {result.message}
        </div>
      ) : null}
      <div className="facturas-actions">
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Registrando…' : 'Registrar pago'}
        </Button>
      </div>
    </form>
  )
}
