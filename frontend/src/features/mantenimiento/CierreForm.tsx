import { zodResolver } from '@hookform/resolvers/zod'
import { cierreOrdenSchema, type DatosCierre, type ValoresCierre } from '@equitrak/shared'
import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { useFetcher } from 'react-router'
import { toFieldErrors } from '../catalogo/equipos/errores-del-servidor.ts'
import type { ClientActionResult } from '../clientes/types.ts'
import { CampoTexto } from './campos.tsx'
import Button from '../../components/ui/Button.tsx'

interface CierreFormProps {
  labelledBy: string
}

/**
 * Cierre de la orden con su coste final, enviado a la action del detalle sin
 * navegar. Acepta el coste con comas en los miles y lo envía con 2 decimales.
 */
export default function CierreForm({ labelledBy }: CierreFormProps) {
  const fetcher = useFetcher<ClientActionResult>()
  const result = fetcher.data
  const fieldErrors = result?.fieldErrors
  // react-hook-form aplica `errors` y enfoca su primer campo cada vez que cambia su referencia.
  const serverErrors = useMemo(() => toFieldErrors<ValoresCierre>(fieldErrors), [fieldErrors])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresCierre, unknown, DatosCierre>({
    resolver: zodResolver(cierreOrdenSchema),
    defaultValues: { costo: '' },
    errors: serverErrors,
  })
  const submitting = fetcher.state !== 'idle'

  return (
    <form
      className="mantenimiento-form"
      aria-labelledby={labelledBy}
      noValidate
      onSubmit={handleSubmit((values) =>
        fetcher.submit(values, { method: 'post', encType: 'application/json' }),
      )}
    >
      <p className="mantenimiento-hint">
        Se cierra hoy con el coste total del trabajo, y el equipo vuelve a estar disponible.
      </p>
      <CampoTexto
        label="Coste final (L)"
        {...register('costo')}
        inputMode="decimal"
        autoComplete="off"
        placeholder="Ej. 2500.00…"
        error={errors.costo?.message}
      />
      {result?.type === 'error' ? (
        <div className="mantenimiento-message" role="alert">
          {result.message}
        </div>
      ) : null}
      <div className="mantenimiento-actions">
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Cerrando…' : 'Cerrar orden'}
        </Button>
      </div>
    </form>
  )
}
