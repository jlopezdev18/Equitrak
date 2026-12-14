import { zodResolver } from '@hookform/resolvers/zod'
import { nuevoEmpleadoSchema, type DatosNuevoEmpleado } from '@equitrak/shared'
import { UserRoundPlus } from 'lucide-react'
import { useId, useMemo, type ReactNode } from 'react'
import { useForm, type FieldErrors, type UseFormRegisterReturn } from 'react-hook-form'
import type { FetcherWithComponents } from 'react-router'
import type { PersonalActionResult } from './personal.ts'
import Button from '../../components/ui/Button.tsx'

interface Campo {
  name: keyof DatosNuevoEmpleado
  label: string
  type: 'text' | 'tel' | 'email' | 'password'
  autoComplete: string
  inputMode?: 'tel' | 'email'
  placeholder?: string
  /** Una aclaración bajo el campo, como el mínimo de la contraseña. */
  hint?: string
  /** El campo ocupa las dos columnas, como el nombre. */
  wide?: boolean
}

/** Los datos del empleado, en su orden. */
const camposDatos: readonly Campo[] = [
  {
    name: 'name',
    label: 'Nombre y apellido',
    type: 'text',
    autoComplete: 'off',
    placeholder: 'Ej. Luis Mejía…',
    wide: true,
  },
  {
    name: 'phone',
    label: 'Teléfono',
    type: 'tel',
    autoComplete: 'off',
    inputMode: 'tel',
    placeholder: 'Ej. 9999-1234…',
  },
  {
    name: 'email',
    label: 'Correo electrónico (opcional)',
    type: 'email',
    autoComplete: 'off',
    inputMode: 'email',
    placeholder: 'Ej. luis@gmail.com…',
  },
]

/** Las contraseñas son del empleado, no del admin. */
const camposAcceso: readonly Campo[] = [
  {
    name: 'password',
    label: 'Contraseña',
    type: 'password',
    autoComplete: 'new-password',
    hint: 'Mínimo 8 caracteres.',
  },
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
  for (const { name } of [...camposDatos, ...camposAcceso]) {
    const message = result.fieldErrors[name]
    if (message) errores[name] = { type: 'server', message }
  }
  return errores
}

/** Un grupo de campos con su título, en dos columnas en pantallas anchas. */
function GrupoDeCampos({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="personal-form-group">
      <legend>{legend}</legend>
      <div className="personal-form-fields">{children}</div>
    </fieldset>
  )
}

interface CampoEmpleadoProps {
  campo: Campo
  /** Prefijo único de los ids del formulario. */
  idPrefix: string
  error?: string
  autoFocus?: boolean
  registration: UseFormRegisterReturn<keyof DatosNuevoEmpleado>
}

/** Un campo con su etiqueta; el error y la aclaración lo describen. */
function CampoEmpleado({ campo, idPrefix, error, autoFocus, registration }: CampoEmpleadoProps) {
  const { name, label, type, autoComplete, inputMode, placeholder, hint, wide } = campo
  const id = `${idPrefix}-${name}`
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [error ? errorId : '', hint ? hintId : ''].filter(Boolean).join(' ')

  return (
    <div className={wide ? 'personal-field personal-field-wide' : 'personal-field'}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        inputMode={inputMode}
        placeholder={placeholder}
        spellCheck={type === 'email' ? false : undefined}
        autoFocus={autoFocus}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy || undefined}
        {...registration}
      />
      {error ? (
        <span id={errorId} className="personal-field-error">
          {error}
        </span>
      ) : null}
      {hint ? (
        <span id={hintId} className="personal-field-hint">
          {hint}
        </span>
      ) : null}
    </div>
  )
}

interface EmpleadoFormProps {
  fetcher: FetcherWithComponents<PersonalActionResult>
  /** Envía a la action los valores ya validados. */
  onSave: (values: DatosNuevoEmpleado) => Promise<void>
  onCancel: () => void
}

/**
 * Formulario del empleado nuevo (JOS-73), en una tarjeta con dos grupos: los
 * datos del empleado y su acceso. Valida con el esquema compartido y muestra
 * junto a cada campo tanto ese error como el que devuelva la API.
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

  function renderCampo(campo: Campo) {
    return (
      <CampoEmpleado
        key={campo.name}
        campo={campo}
        idPrefix={formId}
        error={errors[campo.name]?.message}
        // El formulario se abre con un clic del admin, que espera escribir en él.
        autoFocus={campo.name === 'name'}
        registration={register(campo.name)}
      />
    )
  }

  return (
    <form
      className="personal-form"
      aria-label="Crear empleado"
      noValidate
      onSubmit={handleSubmit(onSave)}
    >
      <div className="personal-form-header">
        <span className="personal-form-icon" aria-hidden="true">
          <UserRoundPlus />
        </span>
        <div>
          <h2>Nuevo empleado</h2>
          <p>Entrará con su teléfono y la contraseña que defina aquí.</p>
        </div>
      </div>
      <GrupoDeCampos legend="Datos del empleado">{camposDatos.map(renderCampo)}</GrupoDeCampos>
      <GrupoDeCampos legend="Acceso">{camposAcceso.map(renderCampo)}</GrupoDeCampos>
      {generalError ? (
        <p className="personal-error" role="alert">
          {generalError}
        </p>
      ) : null}
      <div className="personal-form-actions">
        <Button type="submit" disabled={saving}>
          {saving ? 'Creando…' : 'Crear empleado'}
        </Button>
        <Button variant="secondary" type="button" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
