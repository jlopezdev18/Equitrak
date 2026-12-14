import { useId } from 'react'
import { marcasDelEje } from './escala.ts'
import './GraficoDeColumnas.css'

/** Posición de una serie: 0 es la primera de la leyenda y la columna de la izquierda. */
type Serie = 0 | 1

export interface GrupoDeColumnas {
  id: string | number
  /** Lo que se lee bajo el grupo, por ejemplo «nov». */
  etiqueta: string
  /** Segunda línea opcional bajo la etiqueta, por ejemplo el año. */
  subetiqueta?: string
  /** El valor de cada serie, en el orden de `series`. */
  valores: readonly [number, number]
  /** Lo que se muestra al pasar el puntero: el grupo y sus dos cifras. */
  detalle: string
}

interface GraficoDeColumnasProps {
  titulo: string
  /** Nombre de cada serie, en el orden de la leyenda. */
  series: readonly [string, string]
  grupos: readonly GrupoDeColumnas[]
}

/**
 * Gráfico de columnas verticales de dos series, con la escala del eje en
 * lempiras y una leyenda. Es una imagen: los lectores de pantalla solo oyen su
 * nombre y que las cifras están en la tabla del reporte, así que no repite los
 * datos. Al pasar el puntero, cada grupo muestra sus dos cifras.
 *
 * Las columnas son SVG con alturas en porcentaje del alto del gráfico, así que se
 * dibujan sin estilos en línea. Los colores salen de `.reportes-serie-1` y
 * `.reportes-serie-2`, que también usan las tarjetas de totales.
 */
export default function GraficoDeColumnas({ titulo, series, grupos }: GraficoDeColumnasProps) {
  const tituloId = useId()
  const descripcionId = useId()
  const marcas = marcasDelEje(Math.max(0, ...grupos.flatMap(({ valores }) => valores)))
  const tope = marcas.at(-1)?.valor ?? 1

  return (
    <figure
      className="reportes-grafico reportes-columnas"
      aria-labelledby={tituloId}
      aria-describedby={descripcionId}
    >
      <figcaption className="reportes-columnas-cabecera">
        <span id={tituloId} className="reportes-columnas-titulo">
          {titulo}
        </span>
        <span id={descripcionId} className="visually-hidden">
          {`Gráfico de columnas de ${series[0]} y ${series[1]}. Las cifras están en la tabla.`}
        </span>
        <ul className="reportes-leyenda" aria-hidden="true">
          {series.map((nombre, serie) => (
            <li key={nombre}>
              <MuestraDeSerie serie={serie as Serie} />
              {nombre}
            </li>
          ))}
        </ul>
      </figcaption>
      <div className="reportes-columnas-cuerpo" aria-hidden="true">
        <div className="reportes-columnas-eje">
          {marcas.toReversed().map(({ valor, texto }) => (
            <span key={valor}>{texto}</span>
          ))}
        </div>
        <ol className="reportes-columnas-plot">
          {grupos.map(({ id, etiqueta, subetiqueta, valores, detalle }) => (
            <li key={id} className="reportes-columna" title={detalle}>
              <svg className="reportes-columna-barras" focusable="false">
                <Columna serie={0} fraccion={valores[0] / tope} />
                <Columna serie={1} fraccion={valores[1] / tope} />
              </svg>
              <span className="reportes-columna-etiqueta">
                <span>{etiqueta}</span>
                {subetiqueta ? (
                  <span className="reportes-columna-subetiqueta">{subetiqueta}</span>
                ) : null}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  )
}

/**
 * Una columna: el extremo de datos redondeado y la base recta, apoyada en la
 * línea de 0. El segundo rectángulo tapa el redondeo de la mitad inferior. Entre
 * las dos columnas de un grupo queda un hueco del color de la superficie.
 */
function Columna({ serie, fraccion }: { serie: Serie; fraccion: number }) {
  if (fraccion <= 0) return null
  const alto = Math.min(fraccion, 1) * 100
  const x = serie === 0 ? '0' : '52%'
  return (
    <g className={`reportes-serie-${serie + 1}`}>
      <rect x={x} y={`${100 - alto}%`} width="48%" height={`${alto}%`} rx="4" />
      <rect x={x} y={`${100 - alto / 2}%`} width="48%" height={`${alto / 2}%`} />
    </g>
  )
}

/** Cuadro del color de una serie, para la leyenda y las tarjetas de totales. */
export function MuestraDeSerie({ serie }: { serie: Serie }) {
  return (
    <svg className="reportes-muestra" viewBox="0 0 10 10" aria-hidden="true" focusable="false">
      <rect className={`reportes-serie-${serie + 1}`} width="10" height="10" rx="3" />
    </svg>
  )
}
