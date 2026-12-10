import { useId } from 'react'

export interface Barra {
  id: string | number
  etiqueta: string
  /** Largo de la barra, sobre la escala de 0 a `maximo`. */
  valor: number
  /** El valor como se lee en el extremo de la barra, por ejemplo «50 %» o «L 1,250.00». */
  cifra: string
  /** Lo que se añade al pasar el puntero, por ejemplo «15 de 30 días». */
  detalle?: string
}

interface GraficoDeBarrasProps {
  titulo: string
  barras: readonly Barra[]
  /** Valor de una barra que llena toda la pista: 100 para porcentajes. */
  maximo: number
}

/** Marcas del eje, en porcentaje del ancho: líneas de guía tenues detrás de las barras. */
const marcas = [0, 25, 50, 75, 100] as const

/**
 * Gráfico de barras horizontales de una sola serie: una fila por elemento, en el
 * orden recibido, con el nombre, la barra sobre una escala de 0 a `maximo` y la
 * cifra en su extremo. Las barras son SVG con anchos en porcentaje, así que se
 * adaptan al ancho sin estilos en línea. Al pasar el puntero, cada fila muestra
 * su detalle; la tabla de cada reporte tiene los mismos datos para quien no ve el
 * gráfico.
 */
export default function GraficoDeBarras({ titulo, barras, maximo }: GraficoDeBarrasProps) {
  const tituloId = useId()

  return (
    <figure className="reportes-grafico" aria-labelledby={tituloId}>
      <figcaption id={tituloId}>{titulo}</figcaption>
      <ol className="reportes-barras">
        {barras.map(({ id, etiqueta, valor, cifra, detalle }) => {
          const ancho = maximo > 0 ? Math.min(valor / maximo, 1) * 100 : 0
          return (
            <li
              key={id}
              className="reportes-barra"
              title={`${etiqueta}: ${cifra}${detalle ? `, ${detalle}` : ''}`}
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
                {ancho > 0 ? (
                  // Extremo de datos redondeado y base recta: el segundo rectángulo tapa el
                  // redondeo de la mitad izquierda.
                  <svg width={`${ancho}%`} height="100%" overflow="visible">
                    <rect className="reportes-barra-valor" width="100%" height="100%" rx="4" />
                    <rect className="reportes-barra-valor" width="50%" height="100%" />
                  </svg>
                ) : null}
              </svg>
              <span className="reportes-barra-cifra">{cifra}</span>
            </li>
          )
        })}
      </ol>
    </figure>
  )
}
