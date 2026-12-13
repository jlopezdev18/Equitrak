import type { ReactNode } from 'react'

/**
 * Texto que solo leen los lectores de pantalla, para completar un nombre
 * accesible («Quitar la línea 1»). La clase `.visually-hidden` está en index.css;
 * los `caption` de las tablas la usan directamente.
 */
export default function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="visually-hidden">{children}</span>
}
