import type { ReactNode } from 'react'

interface ListaDeLineasProps {
  /** Mensaje que sustituye a la lista cuando no tiene elementos. */
  vacia: string
  /** Un `LineaResumida` por línea. */
  children: ReactNode[]
}

/** Lista compacta de líneas del dashboard, o un mensaje que explica que no hay ninguna. */
export default function ListaDeLineas({ vacia, children }: ListaDeLineasProps) {
  if (children.length === 0) return <p className="dashboard-vacio">{vacia}</p>
  return <ul className="dashboard-lineas">{children}</ul>
}
