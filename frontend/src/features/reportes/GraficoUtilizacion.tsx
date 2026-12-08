import { useId } from 'react'
import { formatearPorcentaje } from './formato.ts'

export interface BarraUtilizacion {
  id: number
  etiqueta: string
  utilizacion: number
  diasAlquilados: number
  diasPosibles: number
}

interface GraficoUtilizacionProps {
  titulo: string
  barras: readonly BarraUtilizacion[]
}

/** Marcas del eje, en porcentaje: líneas de guía tenues detrás de las barras. */
const marcas = [0, 25, 50, 75, 100] as const

/**
 * Gráfico de barras horizontales de una sola serie: una fila por equipo o
 * categoría, en el orden recibido (de la mayor utilización a la menor), con el
 * nombre, la barra sobre una escala de 0 a 100 % y el porcentaje en su extremo.
 * Las barras son SVG con anchos en porcentaje, así que se adaptan al ancho sin
 * estilos en línea. Al pasar el puntero, cada fila muestra sus días; la tabla
 * tiene los mismos datos para quien no ve el gráfico.
 */
export default function GraficoUtilizacion({ titulo, barras }: GraficoUtilizacionProps) {
  const tituloId = useId()

  return (
    <figure className="reportes-grafico" aria-labelledby={tituloId}>
      <figcaption id={tituloId}>{titulo}</figcaption>
      <ol className="reportes-barras">
        {barras.map(({ id, etiqueta, utilizacion, diasAlquilados, diasPosibles }) => (
          <li
            key={id}
            className="reportes-barra"
            title={`${etiqueta}: ${formatearPorcentaje(utilizacion)}, ${diasAlquilados} de ${diasPosibles} días`}
          >
            <span className="reportes-barra-etiqueta">{etiqueta}</span>
            <svg className="reportes-barra-pista" aria-hidden="true" focusable="false">
              {marcas.map((marca) => (
                <line
                  key={marca}
                  className="reportes-barra-guia"
                  x1={`${marca}%`}
                  x2={`${marca}%`}
                  y1="0"
                  y2="100%"
                />
              ))}
              {utilizacion > 0 ? (
                // Extremo de datos redondeado y base recta: el segundo rectángulo tapa el
                // redondeo de la mitad izquierda.
                <svg width={`${utilizacion}%`} height="100%" overflow="visible">
                  <rect className="reportes-barra-valor" width="100%" height="100%" rx="4" />
                  <rect className="reportes-barra-valor" width="50%" height="100%" />
                </svg>
              ) : null}
            </svg>
            <span className="reportes-barra-cifra">{formatearPorcentaje(utilizacion)}</span>
          </li>
        ))}
      </ol>
    </figure>
  )
}
