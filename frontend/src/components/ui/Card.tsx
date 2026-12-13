import type { ComponentPropsWithRef } from 'react'
import { classNames } from './classNames.ts'
import './Card.css'

/**
 * Tarjeta blanca con sombra. Es una `section`: con `aria-labelledby` apuntando
 * a su encabezado, los lectores de pantalla la anuncian como región.
 */
export default function Card({ className, ...props }: ComponentPropsWithRef<'section'>) {
  return <section className={classNames('ui-card', className)} {...props} />
}
