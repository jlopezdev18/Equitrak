import { Cog, Plus } from 'lucide-react'
import { ViewTransition } from 'react'
import { Link, useLoaderData } from 'react-router'
import type { EstadoDeLaLista, ordenesLoader } from './loaders.ts'
import TarjetaDeOrden from './TarjetaDeOrden.tsx'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import EmptyState from '../../components/ui/EmptyState.tsx'
import Paginacion from '../../components/ui/Paginacion.tsx'
import PestanasDeFiltro from '../../components/ui/PestanasDeFiltro.tsx'

/** Cada pestaña: su texto, su URL y el nombre de su lista. */
const pestanas: { estado: EstadoDeLaLista; etiqueta: string; to: string; lista: string }[] = [
  { estado: 'abierta', etiqueta: 'Abiertas', to: '/mantenimiento', lista: 'Órdenes abiertas' },
  {
    estado: 'cerrada',
    etiqueta: 'Cerradas',
    to: '/mantenimiento?estado=cerrada',
    lista: 'Órdenes cerradas',
  },
  {
    estado: 'todas',
    etiqueta: 'Todas',
    to: '/mantenimiento?estado=todas',
    lista: 'Todas las órdenes',
  },
]

/** «1 orden abierta», «3 órdenes cerradas» o, en «Todas», «3 órdenes». */
function countLabel(total: number, estado: EstadoDeLaLista): string {
  const ordenes = total === 1 ? '1 orden' : `${total} órdenes`
  if (estado === 'todas') return ordenes
  return total === 1 ? `${ordenes} ${estado}` : `${ordenes} ${estado}s`
}

/** «No hay órdenes abiertas.», o «No hay órdenes.» en «Todas». */
function sinOrdenesLabel(estado: EstadoDeLaLista): string {
  return estado === 'todas' ? 'No hay órdenes.' : `No hay órdenes ${estado}s.`
}

/**
 * Órdenes de mantenimiento abiertas, cerradas o todas, como tarjetas, con la
 * pestaña y la página en la URL. Al cambiar de pestaña, el fondo de la actual
 * se desliza (PestanasDeFiltro) y la lista se funde con la otra; la clase del
 * fundido está en `mantenimiento.css`.
 */
export default function OrdenesPage() {
  const { estado, ordenes } = useLoaderData<typeof ordenesLoader>()
  const { datos, pagina, limite, total } = ordenes
  const lista = pestanas.find((pestana) => pestana.estado === estado)?.lista

  return (
    <div className="mantenimiento">
      <title>Mantenimiento — Equitrak</title>
      <div className="mantenimiento-header">
        <h1>Mantenimiento</h1>
        <ButtonLink to="/mantenimiento/nueva">Abrir orden</ButtonLink>
      </div>
      <PestanasDeFiltro
        etiqueta="Estado de las órdenes"
        transicion="mantenimiento-pestana-actual"
        pestanas={pestanas.map((pestana) => ({
          etiqueta: pestana.etiqueta,
          to: pestana.to,
          actual: pestana.estado === estado,
        }))}
      />
      {/* La clave por estado limita el fundido al cambio de pestaña: paginar no lo anima. */}
      <ViewTransition
        key={estado}
        enter="mantenimiento-fundido"
        exit="mantenimiento-fundido"
        update="none"
      >
        {/* Sin órdenes, el aviso visible es el de EmptyState; el estado se sigue anunciando. */}
        <p role="status" className={total === 0 ? 'visually-hidden' : undefined}>
          {total === 0 ? sinOrdenesLabel(estado) : countLabel(total, estado)}
        </p>
        {total === 0 ? <SinOrdenes estado={estado} /> : null}
        {datos.length > 0 ? (
          <ul className="mantenimiento-ordenes" aria-label={lista}>
            {datos.map((orden) => (
              <li key={orden.id}>
                <TarjetaDeOrden orden={orden} conEstado={estado === 'todas'} />
              </li>
            ))}
            {estado === 'cerrada' ? null : (
              <li>
                <Link className="mantenimiento-orden-nueva" to="/mantenimiento/nueva">
                  <Plus aria-hidden="true" />
                  Abrir orden de mantenimiento
                </Link>
              </li>
            )}
          </ul>
        ) : null}
        <Paginacion pagina={pagina} limite={limite} total={total} />
      </ViewTransition>
    </div>
  )
}

/** Estado vacío de cada pestaña, con la acción que la llena. */
function SinOrdenes({ estado }: { estado: EstadoDeLaLista }) {
  if (estado === 'cerrada') {
    return (
      <EmptyState title="Sin órdenes cerradas" icon={<Cog />}>
        <p>Las órdenes aparecen aquí al cerrarlas con su coste.</p>
        <ButtonLink variant="secondary" to="/mantenimiento">
          Ver órdenes abiertas
        </ButtonLink>
      </EmptyState>
    )
  }
  return (
    <EmptyState title={estado === 'todas' ? 'Sin órdenes' : 'Sin órdenes abiertas'} icon={<Cog />}>
      <p>Abra una orden cuando un equipo necesite mantenimiento preventivo o correctivo.</p>
      <ButtonLink to="/mantenimiento/nueva">Abrir una orden</ButtonLink>
    </EmptyState>
  )
}
