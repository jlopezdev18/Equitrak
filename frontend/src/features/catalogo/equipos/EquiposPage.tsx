import { formatearLempiras, type Equipo } from '@equitrak/shared'
import { Wrench } from 'lucide-react'
import { Link, useLoaderData, useSearchParams } from 'react-router'
import EquiposBusqueda from './EquiposBusqueda.tsx'
import EstadoBadge from './EstadoBadge.tsx'
import type { equiposLoader } from './loaders.ts'
import ButtonLink from '../../../components/ui/ButtonLink.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import { iniciales } from '../../../components/ui/iniciales.ts'
import ListaDeTarjetas, { TarjetaDeLista } from '../../../components/ui/ListaDeTarjetas.tsx'
import PageHeader from '../../../components/ui/PageHeader.tsx'
import Paginacion from '../../../components/ui/Paginacion.tsx'
import Tabla, { CeldaPrincipal } from '../../../components/ui/Tabla.tsx'
import { usePantallaEstrecha } from '../../../components/ui/usePantallaEstrecha.ts'

function countLabel(total: number): string {
  return total === 1 ? '1 equipo' : `${total} equipos`
}

/** Parámetros de la URL que filtran la lista. */
const filterParams = ['busqueda', 'categoria', 'estado']

/**
 * Lista de equipos con su búsqueda y sus filtros en la URL: una tabla en
 * pantallas anchas y tarjetas en el teléfono, con el mismo enlace al detalle.
 */
export default function EquiposPage() {
  const { equipos, categorias } = useLoaderData<typeof equiposLoader>()
  const { datos, pagina, limite, total } = equipos
  const [searchParams] = useSearchParams()
  const filtered = filterParams.some((name) => searchParams.has(name))
  const telefono = usePantallaEstrecha()

  let summary = countLabel(total)
  if (total === 0) {
    summary = filtered
      ? 'Ningún equipo coincide con la búsqueda.'
      : 'Aún no hay equipos registrados.'
  }

  return (
    <div className="equipos">
      <title>Equipos — Equitrak</title>
      <PageHeader title="Equipos">
        <ButtonLink variant="secondary" to="/equipos/categorias">
          Categorías
        </ButtonLink>
        <ButtonLink to="/equipos/nuevo">Nuevo equipo</ButtonLink>
      </PageHeader>
      <EquiposBusqueda categorias={categorias} />
      {/* Sin equipos, el aviso visible es el de EmptyState; el estado se sigue anunciando. */}
      <p role="status" className={total === 0 ? 'visually-hidden' : undefined}>
        {summary}
      </p>
      {total === 0 ? <SinEquipos filtrada={filtered} /> : null}
      {datos.length > 0 && telefono ? <TarjetasDeEquipos equipos={datos} /> : null}
      {datos.length > 0 && !telefono ? <TablaDeEquipos equipos={datos} /> : null}
      <Paginacion pagina={pagina} limite={limite} total={total} />
    </div>
  )
}

function SinEquipos({ filtrada }: { filtrada: boolean }) {
  return filtrada ? (
    <EmptyState title="Sin resultados" icon={<Wrench />}>
      <p>Pruebe con otra búsqueda o quite algún filtro.</p>
      <ButtonLink variant="secondary" to="/equipos">
        Ver todos los equipos
      </ButtonLink>
    </EmptyState>
  ) : (
    <EmptyState title="Sin equipos todavía" icon={<Wrench />}>
      <p>Registre el primero para poder reservarlo y alquilarlo.</p>
      <ButtonLink to="/equipos/nuevo">Registrar el primer equipo</ButtonLink>
    </EmptyState>
  )
}

function TablaDeEquipos({ equipos }: { equipos: Equipo[] }) {
  return (
    <Tabla etiqueta="Lista de equipos" titulo="Equipos">
      <thead>
        <tr>
          <th scope="col">Equipo</th>
          <th scope="col">Categoría</th>
          <th scope="col">Número de serie</th>
          <th scope="col" className="ui-table-number">
            Tarifa diaria
          </th>
          <th scope="col">Estado</th>
        </tr>
      </thead>
      <tbody>
        {equipos.map(
          ({ id, codigoInterno, nombre, categoria, numeroSerie, tarifaDiaria, estadoMostrado }) => (
            <tr key={id}>
              <CeldaPrincipal marca={iniciales(nombre)} codigo={codigoInterno}>
                <Link to={`/equipos/${id}`}>{nombre}</Link>
              </CeldaPrincipal>
              <td>{categoria}</td>
              <td className="ui-table-nowrap">{numeroSerie}</td>
              <td className="ui-table-number">{formatearLempiras(tarifaDiaria)}</td>
              <td>
                <EstadoBadge estado={estadoMostrado} />
              </td>
            </tr>
          ),
        )}
      </tbody>
    </Tabla>
  )
}

function TarjetasDeEquipos({ equipos }: { equipos: Equipo[] }) {
  return (
    <ListaDeTarjetas etiqueta="Equipos">
      {equipos.map(({ id, codigoInterno, nombre, categoria, tarifaDiaria, estadoMostrado }) => (
        <TarjetaDeLista
          key={id}
          to={`/equipos/${id}`}
          titulo={nombre}
          marca={iniciales(nombre)}
          detalle={`${codigoInterno} · ${categoria}`}
          estado={<EstadoBadge estado={estadoMostrado} />}
          monto={`${formatearLempiras(tarifaDiaria)} / día`}
        />
      ))}
    </ListaDeTarjetas>
  )
}
