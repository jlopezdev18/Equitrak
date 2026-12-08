import type { EstadoAlquiler } from './alquileres.ts'

// Lista de alquileres (docs/alquileres.md): lo que devuelven GET /api/alquileres
// y GET /api/alquileres/clientes.

/** Alquiler en la lista: sus datos principales, su estado y si está vencido. */
export interface ResumenAlquiler {
  id: number
  clienteId: number
  /** Nombre del cliente. */
  cliente: string
  obra: string
  /** Primer día de sus líneas, `AAAA-MM-DD`. */
  fechaInicio: string
  /** Último día de sus líneas, `AAAA-MM-DD`. */
  fechaFin: string
  estado: EstadoAlquiler
  /** Si alguna línea entregada pasó su fecha de fin sin devolverse. */
  vencido: boolean
  /** Total estimado, en lempiras. */
  total: string
}

/** Respuesta de GET /api/alquileres: una página de la lista (ADR 0011). */
export interface PaginaAlquileres {
  datos: ResumenAlquiler[]
  pagina: number
  limite: number
  /** Alquileres que cumplen los filtros, en todas las páginas. */
  total: number
}

/** Cliente con algún alquiler, para filtrar la lista: GET /api/alquileres/clientes. */
export interface ClienteConAlquileres {
  id: number
  nombre: string
}
