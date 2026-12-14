import { formatearLempiras } from '@equitrak/shared'
import { CalendarDays } from 'lucide-react'
import { Link, useLoaderData, useSearchParams } from 'react-router'
import EstadoDelAlquiler from './EstadoDelAlquiler.tsx'
import FiltrosAlquileres from './FiltrosAlquileres.tsx'
import { formatearDia } from './formato.ts'
import type { alquileresLoader } from './loaders.ts'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import EmptyState from '../../components/ui/EmptyState.tsx'
import PageHeader from '../../components/ui/PageHeader.tsx'
import Paginacion from '../../components/ui/Paginacion.tsx'
import Tabla, { CeldaPrincipal } from '../../components/ui/Tabla.tsx'

function countLabel(total: number): string {
  return total === 1 ? '1 alquiler' : `${total} alquileres`
}

/** Parámetros de la URL que filtran la lista. */
const filterParams = ['estado', 'cliente', 'vencidos', 'desde', 'hasta']

/** Lista de alquileres con su estado deducido, la marca de vencido y sus filtros. */
export default function AlquileresPage() {
  const { alquileres, clientes } = useLoaderData<typeof alquileresLoader>()
  const { datos, pagina, limite, total } = alquileres
  const [searchParams] = useSearchParams()
  const filtered = filterParams.some((name) => searchParams.has(name))

  let summary = countLabel(total)
  if (total === 0) {
    summary = filtered
      ? 'Ningún alquiler coincide con los filtros.'
      : 'Aún no hay alquileres registrados.'
  }

  return (
    <div className="alquileres">
      <title>Alquileres — Equitrak</title>
      <PageHeader title="Alquileres">
        <ButtonLink to="/alquileres/nuevo">Nueva reserva</ButtonLink>
      </PageHeader>
      <FiltrosAlquileres clientes={clientes} />
      {/* Sin alquileres, el aviso visible es el de EmptyState; el estado se sigue anunciando. */}
      <p role="status" className={total === 0 ? 'visually-hidden' : undefined}>
        {summary}
      </p>
      {total === 0 ? <SinAlquileres filtrada={filtered} /> : null}
      {datos.length > 0 ? (
        <Tabla etiqueta="Lista de alquileres" titulo="Alquileres">
          <thead>
            <tr>
              <th scope="col">N.º</th>
              <th scope="col">Cliente</th>
              <th scope="col">Obra</th>
              <th scope="col">Desde</th>
              <th scope="col">Hasta</th>
              <th scope="col">Estado</th>
              <th scope="col" className="ui-table-number">
                Total estimado
              </th>
            </tr>
          </thead>
          <tbody>
            {datos.map(
              ({ id, cliente, obra, fechaInicio, fechaFin, estado, vencido, total: importe }) => (
                <tr key={id}>
                  <CeldaPrincipal marca={<CalendarDays />}>
                    <Link to={`/alquileres/${id}`}>{`n.º ${id}`}</Link>
                  </CeldaPrincipal>
                  <td>{cliente}</td>
                  <td>{obra}</td>
                  <td className="ui-table-nowrap">{formatearDia(fechaInicio)}</td>
                  <td className="ui-table-nowrap">{formatearDia(fechaFin)}</td>
                  <td>
                    <EstadoDelAlquiler estado={estado} vencido={vencido} />
                  </td>
                  <td className="ui-table-number">{formatearLempiras(importe)}</td>
                </tr>
              ),
            )}
          </tbody>
        </Tabla>
      ) : null}
      <Paginacion pagina={pagina} limite={limite} total={total} />
    </div>
  )
}

function SinAlquileres({ filtrada }: { filtrada: boolean }) {
  return filtrada ? (
    <EmptyState title="Sin resultados" icon={<CalendarDays />}>
      <p>Pruebe con otros filtros o quite alguno.</p>
      <ButtonLink variant="secondary" to="/alquileres">
        Ver todos los alquileres
      </ButtonLink>
    </EmptyState>
  ) : (
    <EmptyState title="Sin alquileres todavía" icon={<CalendarDays />}>
      <p>Cada alquiler empieza con una reserva de uno o varios equipos.</p>
      <ButtonLink to="/alquileres/nuevo">Crear la primera reserva</ButtonLink>
    </EmptyState>
  )
}
