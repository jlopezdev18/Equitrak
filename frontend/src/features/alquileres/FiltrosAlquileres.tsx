import { estadosAlquiler, type ClienteConAlquileres, type EstadoAlquiler } from '@equitrak/shared'
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import { CampoSeleccion, CampoTexto } from './campos.tsx'
import { estadoAlquilerLabels, formatearDia } from './formato.ts'
import BarraDeFiltros, { type FiltroActivo } from '../../components/ui/BarraDeFiltros.tsx'
import Button from '../../components/ui/Button.tsx'

/** Valores del formulario, como los parámetros de la URL; '' es «todos». */
interface ValoresFiltros {
  estado: string
  cliente: string
  desde: string
  hasta: string
  vencidos: boolean
}

const rangoInvertido = 'La fecha «Hasta» no puede ser anterior a «Desde».'

function esEstadoAlquiler(valor: string): valor is EstadoAlquiler {
  return (estadosAlquiler as readonly string[]).includes(valor)
}

/** Un día `AAAA-MM-DD` como «1 dic 2026»; otro texto de la URL se muestra tal cual. */
function diaLegible(fecha: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha) && !Number.isNaN(Date.parse(fecha))
    ? formatearDia(fecha)
    : fecha
}

/** Los filtros de la URL como chips, con el nombre del estado y del cliente. */
function filtrosActivos(
  { estado, cliente, desde, hasta, vencidos }: ValoresFiltros,
  clientes: ClienteConAlquileres[],
): FiltroActivo[] {
  const activos: FiltroActivo[] = []
  if (estado) {
    const nombre = esEstadoAlquiler(estado) ? estadoAlquilerLabels[estado] : estado
    activos.push({ param: 'estado', etiqueta: `Estado: ${nombre}` })
  }
  if (cliente) {
    const nombre = clientes.find(({ id }) => String(id) === cliente)?.nombre ?? cliente
    activos.push({ param: 'cliente', etiqueta: `Cliente: ${nombre}` })
  }
  if (desde) activos.push({ param: 'desde', etiqueta: `Desde: ${diaLegible(desde)}` })
  if (hasta) activos.push({ param: 'hasta', etiqueta: `Hasta: ${diaLegible(hasta)}` })
  if (vencidos) activos.push({ param: 'vencidos', etiqueta: 'Solo vencidos' })
  return activos
}

/**
 * Filtros de la lista, con los aplicados como chips. Los valores viven en la URL:
 * filtrar vuelve a la primera página y omite los parámetros vacíos. Las fechas
 * `AAAA-MM-DD` se comparan como texto.
 */
export default function FiltrosAlquileres({ clientes }: { clientes: ClienteConAlquileres[] }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const values: ValoresFiltros = {
    estado: searchParams.get('estado') ?? '',
    cliente: searchParams.get('cliente') ?? '',
    desde: searchParams.get('desde') ?? '',
    hasta: searchParams.get('hasta') ?? '',
    vencidos: searchParams.get('vencidos') === 'true',
  }
  // `values` mantiene el formulario igual que la URL, también al volver atrás.
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresFiltros>({ values })
  const vencidosId = useId()

  function filtrar({ estado, cliente, desde, hasta, vencidos }: ValoresFiltros) {
    const next = new URLSearchParams()
    if (estado) next.set('estado', estado)
    if (cliente) next.set('cliente', cliente)
    if (desde) next.set('desde', desde)
    if (hasta) next.set('hasta', hasta)
    if (vencidos) next.set('vencidos', 'true')
    setSearchParams(next)
  }

  return (
    <BarraDeFiltros
      aria-label="Filtrar alquileres"
      activos={filtrosActivos(values, clientes)}
      noValidate
      onSubmit={handleSubmit(filtrar)}
    >
      <CampoSeleccion label="Estado" {...register('estado')}>
        <option value="">Todos</option>
        {estadosAlquiler.map((estado) => (
          <option key={estado} value={estado}>
            {estadoAlquilerLabels[estado]}
          </option>
        ))}
      </CampoSeleccion>
      <CampoSeleccion label="Cliente" {...register('cliente')}>
        <option value="">Todos</option>
        {clientes.map(({ id, nombre }) => (
          <option key={id} value={id}>
            {nombre}
          </option>
        ))}
      </CampoSeleccion>
      <CampoTexto label="Desde" type="date" {...register('desde')} />
      <CampoTexto
        label="Hasta"
        type="date"
        {...register('hasta', {
          validate: (hasta, { desde }) => !hasta || !desde || hasta >= desde || rangoInvertido,
        })}
        error={errors.hasta?.message}
      />
      <div className="alquileres-check">
        <input id={vencidosId} type="checkbox" {...register('vencidos')} />
        <label htmlFor={vencidosId}>Solo vencidos</label>
      </div>
      <Button type="submit">Filtrar</Button>
    </BarraDeFiltros>
  )
}
