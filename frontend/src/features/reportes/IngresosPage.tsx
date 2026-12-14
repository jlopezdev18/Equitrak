import { formatearLempiras, type IngresosDelMes } from '@equitrak/shared'
import { useLoaderData } from 'react-router'
import FiltrosPorMeses from './FiltrosPorMeses.tsx'
import { contar, formatearMes, formatearMesCorto } from './formato.ts'
import GraficoDeColumnas from './GraficoDeColumnas.tsx'
import type { ingresosLoader } from './loaders.ts'
import TablaOrdenable, { type Columna } from './TablaOrdenable.tsx'
import TotalesDeIngresos from './TotalesDeIngresos.tsx'

type Importe = 'facturado' | 'isv' | 'cobrado' | 'saldo'

/** Columna de un importe: se ordena por su valor y se muestra en lempiras. */
function importe(clave: Importe, titulo: string): Columna<IngresosDelMes> {
  return {
    clave,
    titulo,
    numerica: true,
    valor: (fila) => Number(fila[clave]),
    mostrar: (fila) => formatearLempiras(fila[clave]),
  }
}

const columnas: Columna<IngresosDelMes>[] = [
  { clave: 'mes', titulo: 'Mes', valor: ({ mes }) => mes, mostrar: ({ mes }) => formatearMes(mes) },
  { clave: 'facturas', titulo: 'Facturas', valor: ({ facturas }) => facturas, numerica: true },
  importe('facturado', 'Facturado'),
  importe('isv', 'ISV'),
  importe('cobrado', 'Cobrado'),
  importe('saldo', 'Saldo pendiente'),
]

const ordenInicial = { clave: 'mes', direccion: 'ascending' } as const

/**
 * Ingresos de cada mes del rango, de las facturas que siguen vigentes: las
 * tarjetas de totales, el gráfico de lo facturado y lo cobrado, y la tabla
 * ordenable con todos los importes y su fila de totales.
 */
export default function IngresosPage() {
  const { consulta, reporte } = useLoaderData<typeof ingresosLoader>()
  const { totales, meses } = reporte
  const vacio = totales.facturas === 0
  const rango = `de ${formatearMes(reporte.desde)} a ${formatearMes(reporte.hasta)}`

  return (
    <>
      <title>Reporte de ingresos — Equitrak</title>
      <h1>Reporte de ingresos</h1>
      <p className="reportes-hint">
        Facturas emitidas en cada mes que siguen vigentes: lo facturado con ISV, lo cobrado de ellas
        y el saldo pendiente. Las facturas anuladas no cuentan.
      </p>
      <FiltrosPorMeses consulta={consulta} />
      <p role="status" className="reportes-status">
        {vacio
          ? 'No hay facturas vigentes emitidas en este rango.'
          : `${contar(totales.facturas, 'factura vigente', 'facturas vigentes')}, ${rango}.`}
      </p>
      {vacio ? null : (
        <>
          <TotalesDeIngresos totales={totales} />
          <GraficoDeColumnas
            titulo="Facturado y cobrado por mes"
            series={['Facturado', 'Cobrado']}
            grupos={meses.map(({ mes, facturado, cobrado }, indice) => ({
              id: mes,
              etiqueta: formatearMesCorto(mes),
              // El año va bajo el primer mes y bajo cada enero.
              subetiqueta: indice === 0 || mes.endsWith('-01') ? mes.slice(0, 4) : undefined,
              valores: [Number(facturado), Number(cobrado)],
              detalle: `${formatearMes(mes)}: facturado ${formatearLempiras(facturado)}, cobrado ${formatearLempiras(cobrado)}`,
            }))}
          />
          <TablaOrdenable
            titulo="Ingresos por mes"
            columnas={columnas}
            filas={meses}
            claveDeFila={({ mes }) => mes}
            ordenInicial={ordenInicial}
            pie={{ etiqueta: 'Total', fila: { mes: reporte.hasta, ...totales } }}
          />
        </>
      )}
    </>
  )
}
