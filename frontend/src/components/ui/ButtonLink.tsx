import { Link, type LinkProps } from 'react-router'
import { buttonClassName, type ButtonVariant } from './buttonVariants.ts'
import './Button.css'

interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant
  className?: string
}

/** Enlace de navegación con el aspecto de un botón (`Button`). */
export default function ButtonLink({ variant = 'primary', className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClassName(variant, className)} {...props} />
}
