import { estadosMostrados, type Categoria, type EstadoMostrado } from '@equitrak/shared'
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import { estadoLabels } from './formato.ts'
import BarraDeFiltros, { type FiltroActivo } from '../../../components/ui/BarraDeFiltros.tsx'
import Button from '../../../components/ui/Button.tsx'

/** Valores del formulario, como los parámetros de la URL; '' es «todos». */
interface SearchValues {
  busqueda: string
  categoria: string
  estado: string
}

function esEstadoMostrado(valor: string): valor is EstadoMostrado {
  return (estadosMostrados as readonly string[]).includes(valor)
}

/** Los filtros de la URL como chips, con el nombre de la categoría y del estado. */
function filtrosActivos(
  { busqueda, categoria, estado }: SearchValues,
  categorias: Categoria[],
): FiltroActivo[] {
  const activos: FiltroActivo[] = []
  if (busqueda) activos.push({ param: 'busqueda', etiqueta: `Búsqueda: ${busqueda}` })
  if (categoria) {
    const nombre = categorias.find(({ id }) => String(id) === categoria)?.nombre ?? categoria
    activos.push({ param: 'categoria', etiqueta: `Categoría: ${nombre}` })
  }
  if (estado) {
    const nombre = esEstadoMostrado(estado) ? estadoLabels[estado] : estado
    activos.push({ param: 'estado', etiqueta: `Estado: ${nombre}` })
  }
  return activos
}

/**
 * Búsqueda y filtros de la lista, con los filtros aplicados como chips. Los
 * valores viven en la URL: buscar vuelve a la primera página y omite los
 * parámetros vacíos.
 */
export default function EquiposBusqueda({ categorias }: { categorias: Categoria[] }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const values: SearchValues = {
    busqueda: searchParams.get('busqueda') ?? '',
    categoria: searchParams.get('categoria') ?? '',
    estado: searchParams.get('estado') ?? '',
  }
  // `values` mantiene el formulario igual que la URL, también al volver atrás.
  const { register, handleSubmit } = useForm<SearchValues>({ values })
  const searchId = useId()
  const categoriaId = useId()
  const estadoId = useId()

  function search({ busqueda, categoria, estado }: SearchValues) {
    const next = new URLSearchParams()
    if (busqueda.trim()) next.set('busqueda', busqueda.trim())
    if (categoria) next.set('categoria', categoria)
    if (estado) next.set('estado', estado)
    setSearchParams(next)
  }

  return (
    <BarraDeFiltros
      aria-label="Buscar equipos"
      activos={filtrosActivos(values, categorias)}
      onSubmit={handleSubmit(search)}
    >
      <div className="equipos-field">
        <label htmlFor={searchId}>Buscar por código, serie o nombre</label>
        <input
          id={searchId}
          type="search"
          {...register('busqueda')}
          autoComplete="off"
          spellCheck={false}
          placeholder="Ej. EXC-001, CAT0320 o excavadora…"
        />
      </div>
      <div className="equipos-field">
        <label htmlFor={categoriaId}>Categoría</label>
        <select id={categoriaId} {...register('categoria')}>
          <option value="">Todas</option>
          {categorias.map(({ id, nombre }) => (
            <option key={id} value={id}>
              {nombre}
            </option>
          ))}
        </select>
      </div>
      <div className="equipos-field">
        <label htmlFor={estadoId}>Estado</label>
        <select id={estadoId} {...register('estado')}>
          <option value="">Todos</option>
          {estadosMostrados.map((estado) => (
            <option key={estado} value={estado}>
              {estadoLabels[estado]}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit">Buscar</Button>
    </BarraDeFiltros>
  )
}
