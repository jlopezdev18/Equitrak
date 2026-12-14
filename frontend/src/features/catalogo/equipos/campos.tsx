import { useId, type ComponentPropsWithRef } from 'react'
import AmountInput from '../../../components/ui/AmountInput.tsx'
import VisuallyHidden from '../../../components/ui/VisuallyHidden.tsx'

interface CampoProps {
  label: string
  error?: string
  /** Aclaración que describe el campo junto con su error, como por qué no se puede editar. */
  nota?: string
}

/**
 * Ids y atributos de accesibilidad comunes: la nota y el error describen el
 * campo, y el error lo marca como inválido.
 */
function useCampo({ error, nota }: Pick<CampoProps, 'error' | 'nota'>) {
  const id = useId()
  const notaId = `${id}-nota`
  const errorId = `${id}-error`
  const describedBy = [nota && notaId, error && errorId].filter(Boolean).join(' ')
  return {
    id,
    a11y: {
      'aria-invalid': Boolean(error) || undefined,
      'aria-describedby': describedBy || undefined,
    },
    mensajes: (
      <>
        {nota ? (
          <span id={notaId} className="equipos-field-note">
            {nota}
          </span>
        ) : null}
        {error ? (
          <span id={errorId} className="equipos-field-error">
            {error}
          </span>
        ) : null}
      </>
    ),
  }
}

export function CampoTexto({
  label,
  error,
  nota,
  ...inputProps
}: CampoProps & ComponentPropsWithRef<'input'>) {
  const { id, a11y, mensajes } = useCampo({ error, nota })
  return (
    <div className="equipos-field">
      <label htmlFor={id}>{label}</label>
      <input {...inputProps} id={id} {...a11y} />
      {mensajes}
    </div>
  )
}

/** Lista desplegable; sus opciones van como `children`. */
export function CampoSeleccion({
  label,
  error,
  nota,
  children,
  ...selectProps
}: CampoProps & ComponentPropsWithRef<'select'>) {
  const { id, a11y, mensajes } = useCampo({ error, nota })
  return (
    <div className="equipos-field">
      <label htmlFor={id}>{label}</label>
      <select {...selectProps} id={id} {...a11y}>
        {children}
      </select>
      {mensajes}
    </div>
  )
}

/**
 * Importe en lempiras con el prefijo «L» dentro del campo. La etiqueta visible
 * no repite la moneda; su nombre accesible sí: «Tarifa diaria (L)».
 */
export function CampoImporte({
  label,
  error,
  nota,
  ...inputProps
}: CampoProps & ComponentPropsWithRef<'input'>) {
  const { id, a11y, mensajes } = useCampo({ error, nota })
  return (
    <div className="equipos-field">
      <label htmlFor={id}>
        {label}
        <VisuallyHidden> (L)</VisuallyHidden>
      </label>
      <AmountInput {...inputProps} id={id} {...a11y} />
      {mensajes}
    </div>
  )
}
