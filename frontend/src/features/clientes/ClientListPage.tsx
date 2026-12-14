import { Users } from 'lucide-react'
import { Link, useLoaderData, useSearchParams } from 'react-router'
import ClientSearch from './ClientSearch.tsx'
import { clientTypeLabels, formatPhone } from './format.ts'
import type { clientsLoader } from './loaders.ts'
import StatusBadge from './StatusBadge.tsx'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import EmptyState from '../../components/ui/EmptyState.tsx'
import { iniciales } from '../../components/ui/iniciales.ts'
import PageHeader from '../../components/ui/PageHeader.tsx'
import Paginacion from '../../components/ui/Paginacion.tsx'
import Tabla, { CeldaPrincipal } from '../../components/ui/Tabla.tsx'

function countLabel(total: number): string {
  return total === 1 ? '1 cliente' : `${total} clientes`
}

export default function ClientListPage() {
  const { datos, pagina, limite, total } = useLoaderData<typeof clientsLoader>()
  const [searchParams] = useSearchParams()
  const filtered = searchParams.has('busqueda') || searchParams.has('activo')

  let summary = countLabel(total)
  if (total === 0) {
    summary = filtered
      ? 'Ningún cliente coincide con la búsqueda.'
      : 'Aún no hay clientes registrados.'
  }

  return (
    <div className="clientes">
      <title>Clientes — Equitrak</title>
      <PageHeader title="Clientes">
        <ButtonLink to="/clientes/nuevo">Nuevo cliente</ButtonLink>
      </PageHeader>
      <ClientSearch />
      {/* Sin clientes, el aviso visible es el de EmptyState; el estado se sigue anunciando. */}
      <p role="status" className={total === 0 ? 'visually-hidden' : undefined}>
        {summary}
      </p>
      {total === 0 ? <SinClientes filtrada={filtered} /> : null}
      {datos.length > 0 ? (
        <Tabla etiqueta="Lista de clientes" titulo="Clientes">
          <thead>
            <tr>
              <th scope="col">Cliente</th>
              <th scope="col">Tipo</th>
              <th scope="col">Teléfono</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            {datos.map(({ id, nombre, tipo, documento, telefono, activo }) => (
              <tr key={id}>
                <CeldaPrincipal marca={iniciales(nombre)} codigo={documento}>
                  <Link to={`/clientes/${id}`}>{nombre}</Link>
                </CeldaPrincipal>
                <td>{clientTypeLabels[tipo]}</td>
                <td className="ui-table-nowrap">{formatPhone(telefono)}</td>
                <td>
                  <StatusBadge active={activo} />
                </td>
              </tr>
            ))}
          </tbody>
        </Tabla>
      ) : null}
      <Paginacion pagina={pagina} limite={limite} total={total} />
    </div>
  )
}

function SinClientes({ filtrada }: { filtrada: boolean }) {
  return filtrada ? (
    <EmptyState title="Sin resultados" icon={<Users />}>
      <p>Pruebe con otro nombre, documento o teléfono, o quite el filtro.</p>
      <ButtonLink variant="secondary" to="/clientes">
        Ver todos los clientes
      </ButtonLink>
    </EmptyState>
  ) : (
    <EmptyState title="Sin clientes todavía" icon={<Users />}>
      <p>Registre el primero para poder crear reservas.</p>
      <ButtonLink to="/clientes/nuevo">Registrar el primer cliente</ButtonLink>
    </EmptyState>
  )
}
