import { zodResolver } from '@hookform/resolvers/zod'
import { categoriaSchema, type DatosCategoria } from '@equitrak/shared'
import { useId, useMemo } from 'react'
import { useForm, type FieldErrors } from 'react-hook-form'
import type { FetcherWithComponents } from 'react-router'
import type { CategoriaActionResult } from './categorias.ts'

export type CategoriaFetcher = FetcherWithComponents<CategoriaActionResult>

function toFieldErrors(
  result: CategoriaActionResult | undefined,
): FieldErrors<DatosCategoria> | undefined {
  if (result?.type !== 'error' || !result.fieldErrors?.nombre) return undefined
  return { nombre: { type: 'server', message: result.fieldErrors.nombre } }
}

interface CategoriaFormProps {
  /** Nombre accesible del formulario, como «Nueva categoría». */
  label: string
  submitLabel: string
  defaultNombre?: string
  fetcher: CategoriaFetcher
  /** Envía a la action los valores ya validados, con el método y el id que correspondan. */
  onSave: (values: DatosCategoria) => Promise<void>
  onCancel: () => void
}

/**
 * Formulario del nombre de una categoría. Valida con el esquema compartido y muestra
 * junto al campo tanto ese error como el que devuelva la API, como un nombre repetido.
 */
export default function CategoriaForm({
  label,
  submitLabel,
  defaultNombre = '',
  fetcher,
  onSave,
  onCancel,
}: CategoriaFormProps) {
  const fieldId = useId()
  const errorId = `${fieldId}-error`
  // react-hook-form vuelve a aplicar `errors` cada vez que cambia su referencia.
  const serverErrors = useMemo(() => toFieldErrors(fetcher.data), [fetcher.data])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DatosCategoria>({
    resolver: zodResolver(categoriaSchema),
    defaultValues: { nombre: defaultNombre },
    errors: serverErrors,
  })
  const error = errors.nombre?.message
  const generalError =
    fetcher.data?.type === 'error' && !fetcher.data.fieldErrors ? fetcher.data.message : undefined
  const saving = fetcher.state !== 'idle'

  return (
    <form className="categoria-form" aria-label={label} noValidate onSubmit={handleSubmit(onSave)}>
      <div className="categoria-field">
        <label htmlFor={fieldId}>Nombre</label>
        <input
          id={fieldId}
          type="text"
          autoComplete="off"
          // El formulario se abre con un clic del usuario, que espera escribir en él.
          autoFocus
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : undefined}
          {...register('nombre')}
        />
        {error ? (
          <span id={errorId} className="categoria-field-error">
            {error}
          </span>
        ) : null}
      </div>
      <div className="categoria-form-actions">
        <button
          className="categoria-button categoria-button-primary"
          type="submit"
          disabled={saving}
        >
          {submitLabel}
        </button>
        <button className="categoria-button" type="button" onClick={onCancel}>
          Cancelar
        </button>
      </div>
      {generalError ? (
        <p className="categoria-error" role="alert">
          {generalError}
        </p>
      ) : null}
    </form>
  )
}
