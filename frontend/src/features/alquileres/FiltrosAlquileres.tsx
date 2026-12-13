import { estadosAlquiler, type ClienteConAlquileres } from '@equitrak/shared'
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import { CampoSeleccion, CampoTexto } from './campos.tsx'
import { estadoAlquilerLabels } from './formato.ts'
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

/**
 * Filtros de la lista. Los valores viven en la URL: filtrar vuelve a la primera
 * página y omite los parámetros vacíos. Las fechas `AAAA-MM-DD` se comparan como
 * texto.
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
    <form
      className="alquileres-filtros"
      role="search"
      aria-label="Filtrar alquileres"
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
    </form>
  )
}
