import { useId, type ReactNode } from 'react'
import './FormSection.css'

interface FormSectionProps {
  /** Número de la sección en el formulario; es decorativo. */
  number: number
  /** Título de la sección: es su `legend` y el nombre del grupo. */
  title: string
  /** Una aclaración que describe el grupo. */
  description?: string
  /** Una columna, para campos que necesitan el ancho, o dos en escritorio (por defecto). */
  columns?: 1 | 2
  children: ReactNode
}

/**
 * Sección numerada de un formulario largo: un `fieldset` con su `legend`. Sus
 * campos van en dos columnas en escritorio y en una en móvil; `FormSectionFull`
 * hace que un campo ocupe el ancho.
 */
export default function FormSection({
  number,
  title,
  description,
  columns = 2,
  children,
}: FormSectionProps) {
  const descriptionId = useId()

  return (
    <fieldset
      className="ui-form-section"
      data-columns={columns}
      aria-describedby={description ? descriptionId : undefined}
    >
      <legend>
        <span className="ui-form-section-number" aria-hidden="true">
          {number}
        </span>
        {title}
      </legend>
      {description ? (
        <div id={descriptionId} className="ui-form-section-description">
          {description}
        </div>
      ) : null}
      <div className="ui-form-section-fields">{children}</div>
    </fieldset>
  )
}

/** Un campo o aviso de la sección que ocupa todo su ancho, como una dirección. */
export function FormSectionFull({ children }: { children: ReactNode }) {
  return <div className="ui-form-section-full">{children}</div>
}
