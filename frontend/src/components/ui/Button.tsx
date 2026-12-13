import type { ComponentPropsWithRef } from 'react'
import { buttonClassName, type ButtonVariant } from './buttonVariants.ts'
import './Button.css'

interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: ButtonVariant
  /** Obligatorio: dentro de un formulario, un botón sin tipo lo envía. */
  type: 'button' | 'submit' | 'reset'
}

/** Botón con las variantes compartidas de la app. */
export default function Button({ variant = 'primary', className, type, ...props }: ButtonProps) {
  return <button type={type} className={buttonClassName(variant, className)} {...props} />
}
