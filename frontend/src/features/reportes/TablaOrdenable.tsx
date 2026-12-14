import { useState, type ReactNode } from 'react'

type Direccion = 'ascending' | 'descending'

export interface Columna<T> {
  clave: string
  titulo: string
  /** Valor por el que se ordena la columna. */
  valor: (fila: T) => string | number
  /** Contenido de la celda; sin él, el valor tal cual. */
  mostrar?: (fila: T) => ReactNode
  /** Las cifras se alinean a la derecha y empiezan ordenándose de mayor a menor. */
  numerica?: boolean
}

interface TablaOrdenableProps<T> {
  titulo: string
  columnas: readonly Columna<T>[]
  filas: readonly T[]
  claveDeFila: (fila: T) => string | number
  /** Columna por la que llegan ordenadas las filas y su dirección. */
  ordenInicial: { clave: string; direccion: Direccion }
  /**
   * Fila de totales al pie, que no se ordena: su encabezado ocupa la primera
   * columna y las demás muestran `fila` con el formato de cada columna.
   */
  pie?: { etiqueta: string; fila: T }
}

function comparar(a: string | number, b: string | number): number {
  return typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a).localeCompare(String(b), 'es')
}

/**
 * Tabla que se ordena al pulsar el encabezado de una columna: la primera vez, el
 * texto de la A a la Z y las cifras de mayor a menor; la siguiente, al revés.
 * `aria-sort` marca la columna y la dirección. El orden es estable: a la par se
 * conserva el que dio la API. La fila de totales, si la hay, queda siempre al pie.
 */
export default function TablaOrdenable<T>({
  titulo,
  columnas,
  filas,
  claveDeFila,
  ordenInicial,
  pie,
}: TablaOrdenableProps<T>) {
  const [orden, setOrden] = useState(ordenInicial)
  const columnaOrden = columnas.find(({ clave }) => clave === orden.clave) ?? columnas[0]
  const signo = orden.direccion === 'ascending' ? 1 : -1
  const ordenadas = filas.toSorted(
    (a, b) => signo * comparar(columnaOrden.valor(a), columnaOrden.valor(b)),
  )

  function ordenarPor({ clave, numerica }: Columna<T>) {
    setOrden((actual) => {
      if (actual.clave === clave) {
        return {
          clave,
          direccion: actual.direccion === 'ascending' ? 'descending' : 'ascending',
        }
      }
      return { clave, direccion: numerica ? 'descending' : 'ascending' }
    })
  }

  return (
    <div className="reportes-table" role="region" aria-label={titulo} tabIndex={0}>
      <table>
        <caption className="visually-hidden">{titulo}</caption>
        <thead>
          <tr>
            {columnas.map((columna) => {
              const actual = columna.clave === columnaOrden.clave
              return (
                <th
                  key={columna.clave}
                  scope="col"
                  className={columna.numerica ? 'reportes-number' : undefined}
                  aria-sort={actual ? orden.direccion : undefined}
                >
                  <button type="button" onClick={() => ordenarPor(columna)}>
                    {columna.titulo}
                    <span className="reportes-sort" aria-hidden="true" data-activo={actual}>
                      {actual && orden.direccion === 'ascending' ? '↑' : '↓'}
                    </span>
                  </button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {ordenadas.map((fila) => (
            <tr key={claveDeFila(fila)}>
              {columnas.map((columna) => (
                <Celda key={columna.clave} columna={columna} fila={fila} />
              ))}
            </tr>
          ))}
        </tbody>
        {pie ? (
          <tfoot>
            <tr>
              <th scope="row">{pie.etiqueta}</th>
              {columnas.slice(1).map((columna) => (
                <Celda key={columna.clave} columna={columna} fila={pie.fila} />
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  )
}

function Celda<T>({ columna, fila }: { columna: Columna<T>; fila: T }) {
  return (
    <td className={columna.numerica ? 'reportes-number' : undefined}>
      {columna.mostrar ? columna.mostrar(fila) : columna.valor(fila)}
    </td>
  )
}
