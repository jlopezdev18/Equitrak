import { formatearLempiras, type PaginaAlquileres } from '@equitrak/shared'
import { useId } from 'react'
import { Link } from 'react-router'
import EstadoDelAlquiler from '../alquileres/EstadoDelAlquiler.tsx'
import { formatearDia } from '../alquileres/formato.ts'
import Card from '../../components/ui/Card.tsx'
import CompactList, { CompactListItem } from '../../components/ui/CompactList.tsx'
import VisuallyHidden from '../../components/ui/VisuallyHidden.tsx'

interface AlquileresDelClienteProps {
  clienteId: number
  alquileres: PaginaAlquileres
}

/**
 * Alquileres del cliente como lista compacta, del más reciente al más antiguo,
 * cada uno enlazado a su detalle. Si no caben todos, enlaza a la lista de
 * alquileres filtrada por el cliente.
 */
export default function AlquileresDelCliente({ clienteId, alquileres }: AlquileresDelClienteProps) {
  const headingId = useId()
  const { datos, total } = alquileres

  return (
    <Card className="clientes-card" aria-labelledby={headingId}>
      <h2 id={headingId}>Alquileres</h2>
      {datos.length === 0 ? (
        <p>Este cliente aún no tiene alquileres.</p>
      ) : (
        <CompactList aria-labelledby={headingId}>
          {datos.map(({ id, obra, fechaInicio, fechaFin, estado, vencido, total: importe }) => (
            <CompactListItem
              key={id}
              title={<Link to={`/alquileres/${id}`}>{`Alquiler n.º ${id}`}</Link>}
              aside={
                <>
                  <EstadoDelAlquiler estado={estado} vencido={vencido} />
                  <span>
                    <VisuallyHidden>Total: </VisuallyHidden>
                    {formatearLempiras(importe)}
                  </span>
                </>
              }
            >
              <span>{obra}</span>
              <span>{`Del ${formatearDia(fechaInicio)} al ${formatearDia(fechaFin)}`}</span>
            </CompactListItem>
          ))}
        </CompactList>
      )}
      {total > datos.length ? (
        <p className="clientes-card-footer">
          {`Se muestran los ${datos.length} más recientes de ${total}.`}{' '}
          <Link to={`/alquileres?${new URLSearchParams({ cliente: String(clienteId) })}`}>
            Ver todos sus alquileres
          </Link>
        </p>
      ) : null}
    </Card>
  )
}
