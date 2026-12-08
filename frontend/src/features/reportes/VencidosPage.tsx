import type { LineaVencidaDelReporte } from '@equitrak/shared'
import { Link, useLoaderData } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'
import { formatPhone } from '../clientes/format.ts'
import { contar } from './formato.ts'
import type { vencidosLoader } from './loaders.ts'
import TablaOrdenable, { type Columna } from './TablaOrdenable.tsx'

const columnas: Columna<LineaVencidaDelReporte>[] = [
  {
    clave: 'cliente',
    titulo: 'Cliente',
    valor: ({ cliente }) => cliente,
    mostrar: ({ cliente, alquilerId }) => <Link to={`/alquileres/${alquilerId}`}>{cliente}</Link>,
  },
  {
    clave: 'telefono',
    titulo: 'Teléfono',
    valor: ({ telefono }) => telefono,
    mostrar: ({ telefono }) => formatPhone(telefono),
  },
  {
    clave: 'equipo',
    titulo: 'Equipo',
    valor: ({ codigoInterno, equipo }) => `${codigoInterno} · ${equipo}`,
  },
  { clave: 'obra', titulo: 'Obra', valor: ({ obra }) => obra },
  {
    clave: 'fechaFin',
    titulo: 'Fecha de fin',
    valor: ({ fechaFin }) => fechaFin,
    mostrar: ({ fechaFin }) => formatearDia(fechaFin),
  },
  {
    clave: 'diasDeAtraso',
    titulo: 'Días de atraso',
    valor: ({ diasDeAtraso }) => diasDeAtraso,
    numerica: true,
  },
]

const ordenInicial = { clave: 'diasDeAtraso', direccion: 'descending' } as const

/**
 * Las líneas vencidas hoy, de la más atrasada a la menos, con el cliente al que
 * llamar. Coinciden con el filtro «Vencidos» de la lista de alquileres.
 */
export default function VencidosPage() {
  const { hoy, datos } = useLoaderData<typeof vencidosLoader>()

  return (
    <>
      <title>Alquileres vencidos — Equitrak</title>
      <h1>Alquileres vencidos</h1>
      <p className="reportes-hint">
        Equipos entregados cuya fecha de fin ya pasó y que el cliente aún no devuelve. Son los
        mismos alquileres del filtro «Vencidos» de la lista de alquileres.
      </p>
      <p role="status" className="reportes-status">
        {datos.length === 0
          ? 'No hay alquileres vencidos.'
          : `${contar(datos.length, 'línea vencida', 'líneas vencidas')} al ${formatearDia(hoy)}.`}
      </p>
      {datos.length === 0 ? null : (
        <TablaOrdenable
          titulo="Líneas vencidas"
          columnas={columnas}
          filas={datos}
          claveDeFila={({ id }) => id}
          ordenInicial={ordenInicial}
        />
      )}
    </>
  )
}
