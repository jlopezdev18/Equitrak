import {
  formatearLempiras,
  type OrdenMantenimiento,
  type TipoMantenimiento,
} from '@equitrak/shared'
import { Check, Clock, TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router'
import { formatearDia } from '../alquileres/formato.ts'
import Badge, { type BadgeTone } from '../../components/ui/Badge.tsx'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import { classNames } from '../../components/ui/classNames.ts'
import VisuallyHidden from '../../components/ui/VisuallyHidden.tsx'
import {
  diasAbierta,
  estadoOrdenLabels,
  pasaDelUmbral,
  textoDiasAbierta,
  tipoLabels,
  UMBRAL_DE_DIAS_ABIERTA,
} from './formato.ts'
import './TarjetaDeOrden.css'

/** Correctiva en naranja, preventiva en el verde de la marca, como en la maqueta. */
const tipoTonos: Record<TipoMantenimiento, BadgeTone> = {
  correctiva: 'accent',
  preventiva: 'brand',
}

interface TarjetaDeOrdenProps {
  orden: OrdenMantenimiento
  /** Añade el estado (Abierta o Cerrada), para listas que mezclan las dos. */
  conEstado?: boolean
}

/**
 * Una orden de mantenimiento en la lista: su número (enlace al detalle), su
 * tipo, el equipo, la descripción y cuántos días lleva abierta, en rojo si pasa
 * de `UMBRAL_DE_DIAS_ABIERTA`. Mientras está abierta, «Cerrar orden» lleva al
 * detalle, que pide el coste final.
 */
export default function TarjetaDeOrden({ orden, conEstado = false }: TarjetaDeOrdenProps) {
  const tituloId = useId()
  const titulo = `Orden n.º ${orden.id}`
  const detalle = `/mantenimiento/${orden.id}`
  const abierta = orden.estado === 'abierta'
  const dias = diasAbierta(orden)
  // Solo avisa mientras sigue abierta: una cerrada ya no retiene el equipo.
  const aviso = abierta && pasaDelUmbral(dias)

  return (
    <article className="mantenimiento-orden" data-tipo={orden.tipo} aria-labelledby={tituloId}>
      <header className="mantenimiento-orden-header">
        <h2 id={tituloId} className="mantenimiento-orden-titulo">
          <Link to={detalle}>{titulo}</Link>
        </h2>
        <span className="mantenimiento-orden-badges">
          {conEstado ? (
            <Badge tone={abierta ? 'warning' : 'success'}>{estadoOrdenLabels[orden.estado]}</Badge>
          ) : null}
          <Badge tone={tipoTonos[orden.tipo]}>{tipoLabels[orden.tipo]}</Badge>
        </span>
      </header>
      <p className="mantenimiento-orden-equipo">
        <span className="mantenimiento-orden-equipo-nombre">{orden.equipo}</span>{' '}
        <span className="mantenimiento-orden-codigo">{orden.codigoInterno}</span>
      </p>
      <p className="mantenimiento-orden-descripcion">{orden.descripcion}</p>
      <p
        className={classNames(
          'mantenimiento-orden-dias',
          aviso && 'mantenimiento-orden-dias-aviso',
        )}
      >
        {aviso ? <TriangleAlert aria-hidden="true" /> : <Clock aria-hidden="true" />}
        <span>
          {textoDiasAbierta(dias, orden.estado)}
          {aviso ? (
            <>
              {' '}
              <VisuallyHidden>{`(más de ${UMBRAL_DE_DIAS_ABIERTA} días)`}</VisuallyHidden>
            </>
          ) : null}
        </span>
      </p>
      <dl className="mantenimiento-orden-datos">
        <div>
          <dt>Apertura</dt>
          <dd>{formatearDia(orden.fechaApertura)}</dd>
        </div>
        {abierta ? (
          <div>
            <dt>Abierta por</dt>
            <dd>{orden.abiertaPor}</dd>
          </div>
        ) : (
          <div>
            <dt>Cierre</dt>
            <dd>{orden.fechaCierre ? formatearDia(orden.fechaCierre) : '—'}</dd>
          </div>
        )}
        <div>
          <dt>{abierta ? 'Coste anotado' : 'Coste final'}</dt>
          <dd className="mantenimiento-orden-coste">
            {orden.costo ? formatearLempiras(orden.costo) : 'Sin anotar'}
          </dd>
        </div>
      </dl>
      {abierta ? (
        <div className="mantenimiento-orden-acciones">
          <ButtonLink variant="secondary" to={detalle}>
            <Check aria-hidden="true" />
            Cerrar orden <VisuallyHidden>{`n.º ${orden.id}`}</VisuallyHidden>
          </ButtonLink>
        </div>
      ) : null}
    </article>
  )
}
