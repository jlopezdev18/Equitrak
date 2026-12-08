import type { UtilizacionCategoria, UtilizacionEquipo } from '@equitrak/shared'
import { useLoaderData } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'
import FiltrosUtilizacion from './FiltrosUtilizacion.tsx'
import { contarFilas, formatearPorcentaje } from './formato.ts'
import GraficoDeBarras from './GraficoDeBarras.tsx'
import type { utilizacionLoader } from './loaders.ts'
import TablaOrdenable, { type Columna } from './TablaOrdenable.tsx'

/** Lo común a las filas de las dos agrupaciones, con el nombre que lleva su barra. */
interface FilaConBarra {
  id: number
  etiqueta: string
  utilizacion: number
  diasAlquilados: number
  diasPosibles: number
}

const dias = {
  alquilados: { clave: 'diasAlquilados', titulo: 'Días alquilados', numerica: true },
  posibles: { clave: 'diasPosibles', titulo: 'Días posibles', numerica: true },
  utilizacion: { clave: 'utilizacion', titulo: 'Utilización', numerica: true },
} as const

/** Columnas de días y porcentaje, comunes a las dos agrupaciones. */
function columnasDeDias<T extends FilaConBarra>(): Columna<T>[] {
  return [
    { ...dias.alquilados, valor: ({ diasAlquilados }) => diasAlquilados },
    { ...dias.posibles, valor: ({ diasPosibles }) => diasPosibles },
    {
      ...dias.utilizacion,
      valor: ({ utilizacion }) => utilizacion,
      mostrar: ({ utilizacion }) => formatearPorcentaje(utilizacion),
    },
  ]
}

type FilaEquipo = UtilizacionEquipo & FilaConBarra
type FilaCategoria = UtilizacionCategoria & FilaConBarra

const columnasEquipo: Columna<FilaEquipo>[] = [
  { clave: 'codigoInterno', titulo: 'Código', valor: ({ codigoInterno }) => codigoInterno },
  { clave: 'nombre', titulo: 'Equipo', valor: ({ nombre }) => nombre },
  { clave: 'categoria', titulo: 'Categoría', valor: ({ categoria }) => categoria },
  ...columnasDeDias<FilaEquipo>(),
]

const columnasCategoria: Columna<FilaCategoria>[] = [
  { clave: 'nombre', titulo: 'Categoría', valor: ({ nombre }) => nombre },
  { clave: 'equipos', titulo: 'Equipos', valor: ({ equipos }) => equipos, numerica: true },
  ...columnasDeDias<FilaCategoria>(),
]

const ordenInicial = { clave: 'utilizacion', direccion: 'descending' } as const

/**
 * Utilización por equipo o por categoría en un rango de fechas: el formulario, el
 * gráfico de barras y la tabla ordenable con los mismos datos.
 */
export default function UtilizacionPage() {
  const { consulta, reporte } = useLoaderData<typeof utilizacionLoader>()
  const rango = `del ${formatearDia(reporte.desde)} al ${formatearDia(reporte.hasta)}`
  const vacio = reporte.datos.length === 0

  return (
    <>
      <title>Reporte de utilización — Equitrak</title>
      <h1>Reporte de utilización</h1>
      <p className="reportes-hint">
        Porcentaje de días en que cada equipo estuvo alquilado, de la entrega a la devolución. Los
        días posibles van desde el alta del equipo; los equipos fuera de servicio no cuentan.
      </p>
      <FiltrosUtilizacion consulta={consulta} />
      <p role="status" className="reportes-status">
        {vacio
          ? 'No hay equipos que se pudieran alquilar en este rango.'
          : `${contarFilas(reporte.datos.length, reporte.agrupar)}, ${rango}.`}
      </p>
      {vacio ? null : reporte.agrupar === 'equipo' ? (
        <Resultados
          porLoQue="equipo"
          filas={reporte.datos.map((fila) => ({
            ...fila,
            etiqueta: `${fila.codigoInterno} · ${fila.nombre}`,
          }))}
          columnas={columnasEquipo}
        />
      ) : (
        <Resultados
          porLoQue="categoría"
          filas={reporte.datos.map((fila) => ({ ...fila, etiqueta: fila.nombre }))}
          columnas={columnasCategoria}
        />
      )}
    </>
  )
}

interface ResultadosProps<T extends FilaConBarra> {
  porLoQue: string
  filas: T[]
  columnas: Columna<T>[]
}

/** El gráfico y la tabla de una agrupación. */
function Resultados<T extends FilaConBarra>({ porLoQue, filas, columnas }: ResultadosProps<T>) {
  return (
    <>
      <GraficoDeBarras
        titulo={`Gráfico de utilización por ${porLoQue}`}
        maximo={100}
        barras={filas.map(({ id, etiqueta, utilizacion, diasAlquilados, diasPosibles }) => ({
          id,
          etiqueta,
          valor: utilizacion,
          cifra: formatearPorcentaje(utilizacion),
          detalle: `${diasAlquilados} de ${diasPosibles} días`,
        }))}
      />
      <TablaOrdenable
        // Otra agrupación tiene otras columnas: empieza con el orden de la API.
        key={porLoQue}
        titulo={`Utilización por ${porLoQue}`}
        columnas={columnas}
        filas={filas}
        claveDeFila={({ id }) => id}
        ordenInicial={ordenInicial}
      />
    </>
  )
}
