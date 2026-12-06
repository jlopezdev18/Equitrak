import type { TipoCliente } from '@equitrak/shared'

/** Cliente como lo devuelve la API (docs/clientes.md). */
export interface Client {
  id: number
  nombre: string
  tipo: TipoCliente
  documento: string
  /** En formato E.164, como +50499990000. */
  telefono: string
  direccion: string
  activo: boolean
  /** Fecha ISO en que se registró. */
  creadoEn: string
}

/** Página de GET /api/clientes (ADR 0011). */
export interface ClientPage {
  datos: Client[]
  pagina: number
  limite: number
  total: number
}

/** Resultado de una action de clientes que no navega: el aviso y los errores por campo. */
export interface ClientActionResult {
  type: 'success' | 'error'
  message: string
  fieldErrors?: Record<string, string>
}
