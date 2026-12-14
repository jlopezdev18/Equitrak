import { zodResolver } from '@hookform/resolvers/zod'
import { ubicacionSchema, type CambioUbicacion, type ValoresUbicacion } from '@equitrak/shared'
import { useId, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { useFetcher, type FetcherWithComponents } from 'react-router'
import type { UbicacionActionResult } from './actions.ts'
import { CampoTexto } from './campos.tsx'
import { toFieldErrors } from './errores-del-servidor.ts'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'

const valoresIniciales: ValoresUbicacion = { ubicacion: '', nota: '' }

interface UbicacionFormProps {
  fetcher: FetcherWithComponents<UbicacionActionResult>
  labelledBy: string
}

/**
 * Formulario de la nueva ubicación, enviado con el fetcher de la sección para
 * no salir del detalle. Muestra junto a cada campo los errores de la API.
 */
function UbicacionForm({ fetcher, labelledBy }: UbicacionFormProps) {
  const result = fetcher.data
  const fieldErrors = result?.fieldErrors
  // react-hook-form aplica `errors` y enfoca su primer campo cada vez que cambia su referencia.
  const serverErrors = useMemo(() => toFieldErrors<ValoresUbicacion>(fieldErrors), [fieldErrors])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresUbicacion, unknown, CambioUbicacion>({
    resolver: zodResolver(ubicacionSchema),
    defaultValues: valoresIniciales,
    errors: serverErrors,
  })
  const submitting = fetcher.state !== 'idle'

  return (
    <form
      className="equipos-form"
      aria-labelledby={labelledBy}
      noValidate
      onSubmit={handleSubmit((values) =>
        fetcher.submit(values, { method: 'post', encType: 'application/json' }),
      )}
    >
      <CampoTexto
        label="Nueva ubicación"
        {...register('ubicacion')}
        autoComplete="off"
        placeholder="Ej. Residencial Los Pinos…"
        error={errors.ubicacion?.message}
      />
      <CampoTexto
        label="Nota (opcional)"
        {...register('nota')}
        autoComplete="off"
        placeholder="Ej. Se trasladó con grúa…"
        error={errors.nota?.message}
      />
      {result?.type === 'error' ? (
        <div className="equipos-message" role="alert">
          {result.message}
        </div>
      ) : null}
      <div className="equipos-actions">
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Guardando…' : 'Actualizar ubicación'}
        </Button>
      </div>
    </form>
  )
}

/**
 * Sección del detalle para que el personal actualice la ubicación declarada sin
 * cambiar el estado. Cada cambio guardado vacía el formulario, que se vuelve a
 * montar con la fila nueva del historial como `key`, y lo anuncia.
 */
export default function UbicacionDeclarada() {
  const fetcher = useFetcher<UbicacionActionResult>()
  const headingId = useId()
  const result = fetcher.data
  const saved = result?.type === 'success' ? result : undefined

  return (
    <Card className="equipos-card" aria-labelledby={headingId}>
      <h2 id={headingId}>Actualizar ubicación</h2>
      <UbicacionForm key={saved?.entradaId} fetcher={fetcher} labelledBy={headingId} />
      <p className="equipos-status" role="status">
        {saved?.message}
      </p>
    </Card>
  )
}
