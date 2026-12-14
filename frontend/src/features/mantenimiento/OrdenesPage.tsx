import { formatearLempiras, type EstadoOrden } from '@equitrak/shared'
import { Cog } from 'lucide-react'
import { ViewTransition } from 'react'
import { Link, useLoaderData } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'
import { equipoDeLaOrden, tipoLabels } from './formato.ts'
import type { ordenesLoader } from './loaders.ts'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import EmptyState from '../../components/ui/EmptyState.tsx'
import Paginacion from '../../components/ui/Paginacion.tsx'

/** «1 orden abierta» o «3 órdenes cerradas». */
function countLabel(total: number, estado: EstadoOrden): string {
  return total === 1 ? `1 orden ${estado}` : `${total} órdenes ${estado}s`
}

const pestanas = [
  { estado: 'abierta', label: 'Abiertas', to: '/mantenimiento' },
  { estado: 'cerrada', label: 'Cerradas', to: '/mantenimiento?estado=cerrada' },
] as const

/**
 * Órdenes de mantenimiento abiertas o cerradas, con el estado y la página en la URL.
 * Al cambiar de pestaña, el subrayado se desliza y la lista se funde con la otra;
 * las clases de cada transición están en `mantenimiento.css`.
 */
export default function OrdenesPage() {
  const { estado, ordenes } = useLoaderData<typeof ordenesLoader>()
  const { datos, pagina, limite, total } = ordenes
  const cerradas = estado === 'cerrada'
  const caption = cerradas ? 'Órdenes cerradas' : 'Órdenes abiertas'

  return (
    <div className="mantenimiento">
      <title>Mantenimiento — Equitrak</title>
      <div className="mantenimiento-header">
        <h1>Mantenimiento</h1>
        <ButtonLink to="/mantenimiento/nueva">Abrir orden</ButtonLink>
      </div>
      <nav className="mantenimiento-tabs" aria-label="Estado de las órdenes">
        {pestanas.map((pestana) => {
          const actual = pestana.estado === estado
          return (
            <Link key={pestana.estado} to={pestana.to} aria-current={actual ? 'page' : undefined}>
              {pestana.label}
              {actual ? (
                <ViewTransition name="mantenimiento-pestana-actual" share="mantenimiento-deslizar">
                  <span className="mantenimiento-tabs-indicador" aria-hidden="true" />
                </ViewTransition>
              ) : null}
            </Link>
          )
        })}
      </nav>
      {/* La clave por estado limita el fundido al cambio de pestaña: paginar no lo anima. */}
      <ViewTransition
        key={estado}
        enter="mantenimiento-fundido"
        exit="mantenimiento-fundido"
        update="none"
      >
        {/* Sin órdenes, el aviso visible es el de EmptyState; el estado se sigue anunciando. */}
        <p role="status" className={total === 0 ? 'visually-hidden' : undefined}>
          {total === 0 ? `No hay órdenes ${estado}s.` : countLabel(total, estado)}
        </p>
        {total === 0 ? <SinOrdenes cerradas={cerradas} /> : null}
        {datos.length > 0 ? (
          <div className="mantenimiento-table" role="region" aria-label={caption} tabIndex={0}>
            <table>
              <caption className="visually-hidden">{caption}</caption>
              <thead>
                <tr>
                  <th scope="col">N.º</th>
                  <th scope="col">Equipo</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Descripción</th>
                  <th scope="col">Apertura</th>
                  {cerradas ? (
                    <>
                      <th scope="col">Cierre</th>
                      <th scope="col" className="mantenimiento-number">
                        Coste
                      </th>
                    </>
                  ) : (
                    <th scope="col">Abierta por</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {datos.map((orden) => (
                  <tr key={orden.id}>
                    <td className="mantenimiento-nowrap">
                      <Link to={`/mantenimiento/${orden.id}`}>{`n.º ${orden.id}`}</Link>
                    </td>
                    <td>{equipoDeLaOrden(orden)}</td>
                    <td>{tipoLabels[orden.tipo]}</td>
                    <td className="mantenimiento-wrap">{orden.descripcion}</td>
                    <td className="mantenimiento-nowrap">{formatearDia(orden.fechaApertura)}</td>
                    {cerradas ? (
                      <>
                        <td className="mantenimiento-nowrap">
                          {orden.fechaCierre ? formatearDia(orden.fechaCierre) : '—'}
                        </td>
                        <td className="mantenimiento-number">
                          {orden.costo ? formatearLempiras(orden.costo) : '—'}
                        </td>
                      </>
                    ) : (
                      <td>{orden.abiertaPor}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <Paginacion pagina={pagina} limite={limite} total={total} />
      </ViewTransition>
    </div>
  )
}

function SinOrdenes({ cerradas }: { cerradas: boolean }) {
  return cerradas ? (
    <EmptyState title="Sin órdenes cerradas" icon={<Cog />}>
      <p>Las órdenes aparecen aquí al cerrarlas con su coste.</p>
      <ButtonLink variant="secondary" to="/mantenimiento">
        Ver órdenes abiertas
      </ButtonLink>
    </EmptyState>
  ) : (
    <EmptyState title="Sin órdenes abiertas" icon={<Cog />}>
      <p>Abra una orden cuando un equipo necesite mantenimiento preventivo o correctivo.</p>
      <ButtonLink to="/mantenimiento/nueva">Abrir una orden</ButtonLink>
    </EmptyState>
  )
}
