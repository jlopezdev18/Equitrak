import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import BarraDeFiltros, { type FiltroActivo } from '../../components/ui/BarraDeFiltros.tsx'
import Button from '../../components/ui/Button.tsx'

interface SearchValues {
  busqueda: string
  /** '' (todos), 'true' (activos) o 'false' (inactivos), como el parámetro de la API. */
  activo: string
}

const estadoLabels: Record<string, string> = { true: 'Activos', false: 'Inactivos' }

/** La búsqueda y el estado de la URL como chips. */
function filtrosActivos({ busqueda, activo }: SearchValues): FiltroActivo[] {
  const activos: FiltroActivo[] = []
  if (busqueda) activos.push({ param: 'busqueda', etiqueta: `Búsqueda: ${busqueda}` })
  if (activo)
    activos.push({ param: 'activo', etiqueta: `Estado: ${estadoLabels[activo] ?? activo}` })
  return activos
}

/**
 * Búsqueda y filtro de la lista, con los filtros aplicados como chips. Los
 * valores viven en la URL: buscar vuelve a la primera página y omite los
 * parámetros vacíos.
 */
export default function ClientSearch() {
  const [searchParams, setSearchParams] = useSearchParams()
  const values: SearchValues = {
    busqueda: searchParams.get('busqueda') ?? '',
    activo: searchParams.get('activo') ?? '',
  }
  // `values` mantiene el formulario igual que la URL, también al volver atrás.
  const { register, handleSubmit } = useForm<SearchValues>({ values })
  const searchId = useId()
  const statusId = useId()

  function search({ busqueda, activo }: SearchValues) {
    const next = new URLSearchParams()
    if (busqueda.trim()) next.set('busqueda', busqueda.trim())
    if (activo) next.set('activo', activo)
    setSearchParams(next)
  }

  return (
    <BarraDeFiltros
      aria-label="Buscar clientes"
      activos={filtrosActivos(values)}
      onSubmit={handleSubmit(search)}
    >
      <div className="clientes-field">
        <label htmlFor={searchId}>Buscar por nombre, documento o teléfono</label>
        <input
          id={searchId}
          type="search"
          {...register('busqueda')}
          autoComplete="off"
          spellCheck={false}
          placeholder="Ej. Lempira, 0801-1990 o 9999-0000…"
        />
      </div>
      <div className="clientes-field">
        <label htmlFor={statusId}>Estado</label>
        <select id={statusId} {...register('activo')}>
          <option value="">Todos</option>
          <option value="true">Activos</option>
          <option value="false">Inactivos</option>
        </select>
      </div>
      <Button type="submit">Buscar</Button>
    </BarraDeFiltros>
  )
}
