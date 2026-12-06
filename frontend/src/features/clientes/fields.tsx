import { useId, type ComponentPropsWithRef } from 'react'

interface FieldProps {
  label: string
  error?: string
}

/** Mensaje de error asociado a su campo con aria-describedby. */
function FieldError({ id, error }: { id: string; error?: string }) {
  return error ? (
    <span id={id} className="clientes-field-error">
      {error}
    </span>
  ) : null
}

/** Accesibilidad común: el error describe el campo y lo marca como inválido. */
function useFieldIds(error: string | undefined) {
  const id = useId()
  const errorId = `${id}-error`
  return {
    id,
    errorId,
    a11y: {
      'aria-invalid': Boolean(error) || undefined,
      'aria-describedby': error ? errorId : undefined,
    },
  }
}

export function TextField({
  label,
  error,
  ...inputProps
}: FieldProps & ComponentPropsWithRef<'input'>) {
  const { id, errorId, a11y } = useFieldIds(error)
  return (
    <div className="clientes-field">
      <label htmlFor={id}>{label}</label>
      <input {...inputProps} id={id} {...a11y} />
      <FieldError id={errorId} error={error} />
    </div>
  )
}

export function TextAreaField({
  label,
  error,
  ...textareaProps
}: FieldProps & ComponentPropsWithRef<'textarea'>) {
  const { id, errorId, a11y } = useFieldIds(error)
  return (
    <div className="clientes-field">
      <label htmlFor={id}>{label}</label>
      <textarea {...textareaProps} id={id} {...a11y} />
      <FieldError id={errorId} error={error} />
    </div>
  )
}
