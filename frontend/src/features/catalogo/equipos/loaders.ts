import type {
  Categoria,
  Equipo,
  PaginaEquipos,
  PaginaHistorial,
  PaginaOrdenes,
} from '@equitrak/shared'
import type { LoaderFunctionArgs } from 'react-router'
import { loadJson } from '../../clientes/api.ts'

/** Parámetros de la URL de la lista que se envían a la API, en este orden. */
const listParams = ['busqueda', 'categoria', 'estado', 'pagina'] as const

function loadCategorias(): Promise<Categoria[]> {
  return loadJson<Categoria[]>('/api/categorias')
}

function loadEquipo(id: string | undefined): Promise<Equipo> {
  return loadJson<Equipo>(`/api/equipos/${id}`)
}

/** Equipos con la búsqueda, los filtros y la página de la URL, y las categorías para filtrar. */
export async function equiposLoader({ request }: LoaderFunctionArgs) {
  const search = new URL(request.url).searchParams
  const query = new URLSearchParams()
  for (const name of listParams) {
    const value = search.get(name)?.trim()
    if (value) query.set(name, value)
  }
  const queryString = query.size > 0 ? `?${query}` : ''
  const [equipos, categorias] = await Promise.all([
    loadJson<PaginaEquipos>(`/api/equipos${queryString}`),
    loadCategorias(),
  ])
  return { equipos, categorias }
}

/**
 * El equipo de la URL, la página de su historial de estado indicada en `?pagina=`
 * y sus órdenes de mantenimiento más recientes (hasta 100, el límite de la API).
 * Si no existe, la API responde 404 y lo muestra el ErrorBoundary.
 */
export async function equipoLoader({ params, request }: LoaderFunctionArgs) {
  const pagina = new URL(request.url).searchParams.get('pagina')?.trim()
  const query = pagina ? `?${new URLSearchParams({ pagina })}` : ''
  const ordenesQuery = new URLSearchParams({ equipo: params.id ?? '', limite: '100' })
  const [equipo, historial, ordenes] = await Promise.all([
    loadEquipo(params.id),
    loadJson<PaginaHistorial>(`/api/equipos/${params.id}/historial${query}`),
    loadJson<PaginaOrdenes>(`/api/ordenes-mantenimiento?${ordenesQuery}`),
  ])
  return { equipo, historial, ordenes }
}

/** Las categorías entre las que se elige la del equipo nuevo. */
export async function nuevoEquipoLoader() {
  return { categorias: await loadCategorias() }
}

/** El equipo que se edita y las categorías entre las que se puede mover. */
export async function editarEquipoLoader({ params }: LoaderFunctionArgs) {
  const [equipo, categorias] = await Promise.all([loadEquipo(params.id), loadCategorias()])
  return { equipo, categorias }
}
