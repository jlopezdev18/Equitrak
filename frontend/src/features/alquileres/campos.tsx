import { useId, type ComponentPropsWithRef } from 'react'

interface CampoProps {
  label: string
  error?: string
}

/** Ids y atributos de accesibilidad comunes: el error describe el campo y lo marca como inválido. */
function useCampo(error: string | undefined) {
  const id = useId()
  const errorId = `${id}-error`
  return {
    id,
    a11y: {
      'aria-invalid': Boolean(error) || undefined,
      'aria-describedby': error ? errorId : undefined,
    },
    mensaje: error ? (
      <span id={errorId} className="alquileres-field-error">
        {error}
      </span>
    ) : null,
  }
}

export function CampoTexto({
  label,
  error,
  ...inputProps
}: CampoProps & ComponentPropsWithRef<'input'>) {
  const { id, a11y, mensaje } = useCampo(error)
  return (
    <div className="alquileres-field">
      <label htmlFor={id}>{label}</label>
      <input {...inputProps} id={id} {...a11y} />
      {mensaje}
    </div>
  )
}

/** Lista desplegable; sus opciones van como `children`. */
export function CampoSeleccion({
  label,
  error,
  children,
  ...selectProps
}: CampoProps & ComponentPropsWithRef<'select'>) {
  const { id, a11y, mensaje } = useCampo(error)
  return (
    <div className="alquileres-field">
      <label htmlFor={id}>{label}</label>
      <select {...selectProps} id={id} {...a11y}>
        {children}
      </select>
      {mensaje}
    </div>
  )
}
