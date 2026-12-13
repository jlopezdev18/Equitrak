import { zodResolver } from '@hookform/resolvers/zod'
import { nuevoEmpleadoSchema, type DatosNuevoEmpleado } from '@equitrak/shared'
import { useId, useMemo } from 'react'
import { useForm, type FieldErrors } from 'react-hook-form'
import type { FetcherWithComponents } from 'react-router'
import type { PersonalActionResult } from './personal.ts'

interface Campo {
  name: keyof DatosNuevoEmpleado
  label: string
  type: 'text' | 'tel' | 'email' | 'password'
  autoComplete: string
}

/** Campos del formulario, en su orden. Las contraseñas son del empleado, no del admin. */
const campos: readonly Campo[] = [
  { name: 'name', label: 'Nombre y apellido', type: 'text', autoComplete: 'off' },
  { name: 'phone', label: 'Teléfono', type: 'tel', autoComplete: 'off' },
  { name: 'email', label: 'Correo electrónico (opcional)', type: 'email', autoComplete: 'off' },
  { name: 'password', label: 'Contraseña', type: 'password', autoComplete: 'new-password' },
  {
    name: 'passwordConfirm',
    label: 'Confirmar contraseña',
    type: 'password',
    autoComplete: 'new-password',
  },
]

const valoresIniciales: DatosNuevoEmpleado = {
  name: '',
  phone: '',
  email: '',
  password: '',
  passwordConfirm: '',
}

/** Los errores por campo que devolvió la API, como un teléfono ya registrado. */
function toFieldErrors(
  result: PersonalActionResult | undefined,
): FieldErrors<DatosNuevoEmpleado> | undefined {
  if (result?.type !== 'error' || !result.fieldErrors) return undefined
  const errores: FieldErrors<DatosNuevoEmpleado> = {}
  for (const { name } of campos) {
    const message = result.fieldErrors[name]
    if (message) errores[name] = { type: 'server', message }
  }
  return errores
}

interface EmpleadoFormProps {
  fetcher: FetcherWithComponents<PersonalActionResult>
  /** Envía a la action los valores ya validados. */
  onSave: (values: DatosNuevoEmpleado) => Promise<void>
  onCancel: () => void
}

/**
 * Formulario del empleado nuevo (JOS-73). Valida con el esquema compartido y
 * muestra junto a cada campo tanto ese error como el que devuelva la API.
 */
export default function EmpleadoForm({ fetcher, onSave, onCancel }: EmpleadoFormProps) {
  const formId = useId()
  // react-hook-form vuelve a aplicar `errors` cada vez que cambia su referencia.
  const serverErrors = useMemo(() => toFieldErrors(fetcher.data), [fetcher.data])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DatosNuevoEmpleado>({
    resolver: zodResolver(nuevoEmpleadoSchema),
    defaultValues: valoresIniciales,
    errors: serverErrors,
  })
  const generalError =
    fetcher.data?.type === 'error' && !fetcher.data.fieldErrors ? fetcher.data.message : undefined
  const saving = fetcher.state !== 'idle'

  return (
    <form
      className="personal-form"
      aria-label="Crear empleado"
      noValidate
      onSubmit={handleSubmit(onSave)}
    >
      <div className="personal-form-fields">
        {campos.map(({ name, label, type, autoComplete }, index) => {
          const id = `${formId}-${name}`
          const errorId = `${id}-error`
          const error = errors[name]?.message
          return (
            <div key={name} className="personal-field">
              <label htmlFor={id}>{label}</label>
              <input
                id={id}
                type={type}
                autoComplete={autoComplete}
                // El formulario se abre con un clic del admin, que espera escribir en él.
                autoFocus={index === 0}
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={error ? errorId : undefined}
                {...register(name)}
              />
              {error ? (
                <span id={errorId} className="personal-field-error">
                  {error}
                </span>
              ) : null}
            </div>
          )
        })}
      </div>
      <div className="personal-actions">
        <button className="personal-button personal-button-primary" type="submit" disabled={saving}>
          Crear empleado
        </button>
        <button className="personal-button" type="button" onClick={onCancel}>
          Cancelar
        </button>
      </div>
      {generalError ? (
        <p className="personal-error" role="alert">
          {generalError}
        </p>
      ) : null}
    </form>
  )
}
