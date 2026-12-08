import type { DetalleFactura, PaginaFacturas, TasaIsvVigente } from '@equitrak/shared'
import type { LoaderFunctionArgs } from 'react-router'
import { loadJson } from '../clientes/api.ts'
import { filtroDePagoDe } from './formato.ts'

/**
 * Facturas de la página y con el filtro de pago que pide la URL, de la más
 * reciente a la más antigua. Un filtro de pago desconocido se ignora.
 */
export function facturasLoader({ request }: LoaderFunctionArgs): Promise<PaginaFacturas> {
  const search = new URL(request.url).searchParams
  const query = new URLSearchParams()
  const pago = filtroDePagoDe(search.get('pago'))
  if (pago) query.set('pago', pago)
  const pagina = search.get('pagina')?.trim()
  if (pagina) query.set('pagina', pagina)
  const queryString = query.size > 0 ? `?${query}` : ''
  return loadJson<PaginaFacturas>(`/api/facturas${queryString}`)
}

/** La factura de la URL; si no existe, la API responde 404 y lo muestra el ErrorBoundary. */
export function facturaLoader({ params }: LoaderFunctionArgs): Promise<DetalleFactura> {
  return loadJson<DetalleFactura>(`/api/facturas/${params.id}`)
}

/** La tasa de ISV con que se emiten ahora las facturas. */
export function tasaIsvLoader(): Promise<TasaIsvVigente> {
  return loadJson<TasaIsvVigente>('/api/tasas-isv/vigente')
}
