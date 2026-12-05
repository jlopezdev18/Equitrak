// Simulaciones de la API para las pruebas de la UI: sustituyen fetch, así que no
// hace falta levantar el backend.
import { vi } from 'vitest'

/** Respuesta simulada de la API, u «offline» si la petición no llega al servidor. */
export type MockResponse = { status: number; body?: unknown } | 'offline'

/**
 * Sustituye fetch por respuestas de la API según el método y la URL, como
 * «POST /api/auth/login». Una petición sin respuesta definida falla la prueba.
 */
export function mockApi(responses: Record<string, MockResponse>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const key = `${init?.method ?? 'GET'} ${String(input)}`
    const response = responses[key]
    if (!response) throw new Error(`Petición sin respuesta simulada: ${key}`)
    if (response === 'offline') throw new TypeError('Failed to fetch')
    const { status, body } = response
    return body === undefined ? new Response(null, { status }) : Response.json(body, { status })
  })
}

export const account = {
  id: 1,
  nombreCompleto: 'Ana López',
  correo: 'ana@gmail.com',
  telefono: '9999-0000',
  rol: 'empleado',
  estadoCuenta: 'aprobada',
}
