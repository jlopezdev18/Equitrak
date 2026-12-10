import { formatearLempiras, type CosteDelMes, type EquipoEnMantenimiento } from '@equitrak/shared'
import { Link, useLoaderData } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'
import { tipoLabels } from '../mantenimiento/formato.ts'
import FiltrosPorMeses from './FiltrosPorMeses.tsx'
import { contar, formatearMes } from './formato.ts'
import GraficoDeBarras from './GraficoDeBarras.tsx'
import type { mantenimientoLoader } from './loaders.ts'
import TablaOrdenable, { type Columna } from './TablaOrdenable.tsx'

const columnasEquipos: Columna<EquipoEnMantenimiento>[] = [
  { clave: 'codigoInterno', titulo: 'Código', valor: ({ codigoInterno }) => codigoInterno },
  { clave: 'equipo', titulo: 'Equipo', valor: ({ equipo }) => equipo },
  {
    clave: 'ordenId',
    titulo: 'Orden',
    valor: ({ ordenId }) => ordenId,
    mostrar: ({ ordenId }) => <Link to={`/mantenimiento/${ordenId}`}>Orden {ordenId}</Link>,
  },
  { clave: 'tipo', titulo: 'Tipo', valor: ({ tipo }) => tipoLabels[tipo] },
  {
    clave: 'fechaApertura',
    titulo: 'Abierta el',
    valor: ({ fechaApertura }) => fechaApertura,
    mostrar: ({ fechaApertura }) => formatearDia(fechaApertura),
  },
  {
    clave: 'diasEnMantenimiento',
    titulo: 'Días en mantenimiento',
    valor: ({ diasEnMantenimiento }) => diasEnMantenimiento,
    numerica: true,
  },
]

const columnasCoste: Columna<CosteDelMes>[] = [
  { clave: 'mes', titulo: 'Mes', valor: ({ mes }) => mes, mostrar: ({ mes }) => formatearMes(mes) },
  { clave: 'ordenes', titulo: 'Órdenes cerradas', valor: ({ ordenes }) => ordenes, numerica: true },
  {
    clave: 'coste',
    titulo: 'Coste',
    valor: ({ coste }) => Number(coste),
    mostrar: ({ coste }) => formatearLempiras(coste),
    numerica: true,
  },
]

/**
 * Los equipos que hoy tienen una orden abierta, y el coste de las órdenes
 * cerradas en cada mes del rango, con su gráfico y su tabla.
 */
export default function MantenimientoPage() {
  const { consulta, reporte } = useLoaderData<typeof mantenimientoLoader>()
  const { enMantenimiento, costePorMes, costeTotal } = reporte
  const cerradas = costePorMes.reduce((total, { ordenes }) => total + ordenes, 0)
  const rango = `de ${formatearMes(reporte.desde)} a ${formatearMes(reporte.hasta)}`

  return (
    <>
      <title>Reporte de mantenimiento — Equitrak</title>
      <h1>Reporte de mantenimiento</h1>

      <section className="reportes-seccion">
        <h2>Equipos en mantenimiento</h2>
        <p className="reportes-status">
          {enMantenimiento.length === 0
            ? 'No hay equipos en mantenimiento.'
            : `${contar(enMantenimiento.length, 'equipo', 'equipos')} con una orden abierta.`}
        </p>
        {enMantenimiento.length === 0 ? null : (
          <TablaOrdenable
            titulo="Equipos en mantenimiento"
            columnas={columnasEquipos}
            filas={enMantenimiento}
            claveDeFila={({ ordenId }) => ordenId}
            ordenInicial={{ clave: 'diasEnMantenimiento', direccion: 'descending' }}
          />
        )}
      </section>

      <section className="reportes-seccion">
        <h2>Coste de mantenimiento por mes</h2>
        <p className="reportes-hint">
          Coste final de las órdenes cerradas en cada mes, por su fecha de cierre.
        </p>
        <FiltrosPorMeses consulta={consulta} />
        <p role="status" className="reportes-status">
          {cerradas === 0
            ? 'No se cerraron órdenes en este rango.'
            : `${contar(cerradas, 'orden cerrada', 'órdenes cerradas')} ${rango}, con un coste de ${formatearLempiras(costeTotal)}.`}
        </p>
        {cerradas === 0 ? null : (
          <>
            <GraficoDeBarras
              titulo="Coste por mes"
              maximo={Math.max(...costePorMes.map(({ coste }) => Number(coste)))}
              barras={costePorMes.map(({ mes, ordenes, coste }) => ({
                id: mes,
                etiqueta: formatearMes(mes),
                valor: Number(coste),
                cifra: formatearLempiras(coste),
                detalle: contar(ordenes, 'orden cerrada', 'órdenes cerradas'),
              }))}
            />
            <TablaOrdenable
              titulo="Coste por mes"
              columnas={columnasCoste}
              filas={costePorMes}
              claveDeFila={({ mes }) => mes}
              ordenInicial={{ clave: 'mes', direccion: 'ascending' }}
            />
          </>
        )}
      </section>
    </>
  )
}
