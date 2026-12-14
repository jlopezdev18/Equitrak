import type { PaginaAlquileres } from '@equitrak/shared'
import type { LoaderFunctionArgs } from 'react-router'
import { loadJson } from './api.ts'
import type { Client, ClientPage } from './types.ts'

/** Parámetros de la URL de la lista que se envían a la API, en este orden. */
const listParams = ['busqueda', 'activo', 'pagina'] as const

/** Lista de clientes con la búsqueda, el estado y la página de la URL. */
export function clientsLoader({ request }: LoaderFunctionArgs): Promise<ClientPage> {
  const search = new URL(request.url).searchParams
  const query = new URLSearchParams()
  for (const name of listParams) {
    const value = search.get(name)?.trim()
    if (value) query.set(name, value)
  }
  const queryString = query.size > 0 ? `?${query}` : ''
  return loadJson<ClientPage>(`/api/clientes${queryString}`)
}

/** El cliente de la URL; si no existe, la API responde 404 y lo muestra el ErrorBoundary. */
export function clientLoader({ params }: LoaderFunctionArgs): Promise<Client> {
  return loadJson<Client>(`/api/clientes/${params.id}`)
}

/**
 * El cliente de la URL y sus alquileres más recientes (la primera página de la
 * lista filtrada por él), para su detalle. Si no existe, la API responde 404 y
 * lo muestra el ErrorBoundary.
 */
export async function clientDetailLoader(args: LoaderFunctionArgs) {
  const query = new URLSearchParams({ cliente: args.params.id ?? '' })
  const [client, alquileres] = await Promise.all([
    clientLoader(args),
    loadJson<PaginaAlquileres>(`/api/alquileres?${query}`),
  ])
  return { client, alquileres }
}
