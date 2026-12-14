import type { ComponentPropsWithRef } from 'react'
import { classNames } from './classNames.ts'
import './AmountInput.css'

/**
 * Campo de importe en lempiras con el prefijo «L» dentro del borde. El prefijo
 * es decorativo: la etiqueta del campo nombra la moneda y el valor no lo lleva.
 * Recibe las props del `input`, como su `id`, sus atributos de error y el
 * `register` de react-hook-form.
 */
export default function AmountInput({ className, ...props }: ComponentPropsWithRef<'input'>) {
  return (
    <span className="ui-amount-input">
      <span className="ui-amount-input-prefix" aria-hidden="true">
        L
      </span>
      <input
        inputMode="decimal"
        className={classNames('ui-amount-input-control', className)}
        {...props}
      />
    </span>
  )
}
