// Simulaciones de la API para las pruebas de la UI: sustituyen fetch, así que no
// hace falta levantar el backend.
import { vi, type MockInstance } from 'vitest'

/** Respuesta simulada de la API, u «offline» si la petición no llega al servidor. */
export type MockResponse = { status: number; body?: unknown } | 'offline'

/** Sin sesión: lo que responde GET /api/auth/yo salvo que la prueba diga otra cosa. */
export const noSession: MockResponse = {
  status: 401,
  body: { error: { codigo: 'NO_AUTENTICADO', mensaje: 'Inicie sesión para continuar.' } },
}

/**
 * Sustituye fetch por respuestas de la API según el método y la URL, como
 * «POST /api/auth/login». Una lista da una respuesta por llamada, en orden, y la
 * última se repite. Una petición sin respuesta definida falla la prueba. Por
 * defecto no hay sesión: GET /api/auth/yo responde 401.
 */
export function mockApi(responses: Record<string, MockResponse | MockResponse[]>) {
  const allResponses: Record<string, MockResponse | MockResponse[]> = {
    'GET /api/auth/yo': noSession,
    ...responses,
  }
  const callsByKey = new Map<string, number>()

  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const key = `${init?.method ?? 'GET'} ${String(input)}`
    const entry = allResponses[key]
    if (!entry) throw new Error(`Petición sin respuesta simulada: ${key}`)
    const call = callsByKey.get(key) ?? 0
    callsByKey.set(key, call + 1)
    const response = Array.isArray(entry) ? entry[Math.min(call, entry.length - 1)] : entry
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
  debeCambiarContrasena: false,
}

/** Opciones de cada llamada a fetch con esa URL, en orden. */
export function requestsTo(fetchSpy: MockInstance<typeof fetch>, url: string) {
  return fetchSpy.mock.calls.filter(([input]) => String(input) === url).map(([, init]) => init)
}
