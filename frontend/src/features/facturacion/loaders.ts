import type { DetalleFactura, PaginaFacturas, TasaIsvVigente } from '@equitrak/shared'
import type { LoaderFunctionArgs } from 'react-router'
import { loadJson } from '../clientes/api.ts'

/** Facturas de la página que pide la URL, de la más reciente a la más antigua. */
export function facturasLoader({ request }: LoaderFunctionArgs): Promise<PaginaFacturas> {
  const pagina = new URL(request.url).searchParams.get('pagina')?.trim()
  const query = pagina ? `?${new URLSearchParams({ pagina })}` : ''
  return loadJson<PaginaFacturas>(`/api/facturas${query}`)
}

/** La factura de la URL; si no existe, la API responde 404 y lo muestra el ErrorBoundary. */
export function facturaLoader({ params }: LoaderFunctionArgs): Promise<DetalleFactura> {
  return loadJson<DetalleFactura>(`/api/facturas/${params.id}`)
}

/** La tasa de ISV con que se emiten ahora las facturas. */
export function tasaIsvLoader(): Promise<TasaIsvVigente> {
  return loadJson<TasaIsvVigente>('/api/tasas-isv/vigente')
}
