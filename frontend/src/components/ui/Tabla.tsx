import type { ReactNode } from 'react'
import './Tabla.css'

interface TablaProps {
  /** Nombre de la región desplazable, p. ej. «Lista de equipos». */
  etiqueta: string
  /** Título de la tabla (su `caption`, solo para lectores de pantalla), p. ej. «Equipos». */
  titulo: string
  /** El `thead` y el `tbody`. */
  children: ReactNode
}

/**
 * Tabla de una lista con el estilo compartido: cabecera fija al desplazarse,
 * fila resaltada al pasar el puntero, badges con punto y desplazamiento
 * horizontal propio en pantallas estrechas. La región es enfocable para poder
 * desplazarla con el teclado. Para alinear importes a la derecha, use la clase
 * `ui-table-number` en su `th` y sus `td`; para que una celda no se parta,
 * `ui-table-nowrap`.
 */
export default function Tabla({ etiqueta, titulo, children }: TablaProps) {
  return (
    <div className="ui-table" role="region" aria-label={etiqueta} tabIndex={0}>
      <table>
        <caption className="visually-hidden">{titulo}</caption>
        {children}
      </table>
    </div>
  )
}

interface CeldaPrincipalProps {
  /** Iniciales (`iniciales(nombre)`) o un icono de `lucide-react`; es decorativa. */
  marca: ReactNode
  /** Identificador que se lee debajo del nombre, como el código interno. */
  codigo?: ReactNode
  /** El nombre del registro, normalmente el enlace a su detalle. */
  children: ReactNode
}

/**
 * Primera celda de una fila: la cabecera de la fila (`th scope="row"`) con la
 * marca, el nombre y, debajo, su código.
 */
export function CeldaPrincipal({ marca, codigo, children }: CeldaPrincipalProps) {
  return (
    <th scope="row" className="ui-table-main">
      <span className="ui-table-main-content">
        <span className="ui-table-mark" aria-hidden="true">
          {marca}
        </span>
        <span className="ui-table-main-text">
          {children}
          {/* El espacio separa el nombre del código para los lectores de pantalla. */}
          {codigo ? (
            <>
              {' '}
              <span className="ui-table-code">{codigo}</span>
            </>
          ) : null}
        </span>
      </span>
    </th>
  )
}
