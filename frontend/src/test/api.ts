// Simulaciones de la API para las pruebas de la UI: sustituyen fetch, así que no
// hace falta levantar el backend.
import type { Dashboard } from '@equitrak/shared'
import { vi, type MockInstance } from 'vitest'

/** Respuesta simulada de la API, u «offline» si la petición no llega al servidor. */
export type MockResponse = { status: number; body?: unknown } | 'offline'

/** Sin sesión: lo que responde GET /api/auth/yo salvo que la prueba diga otra cosa. */
export const noSession: MockResponse = {
  status: 401,
  body: { error: { codigo: 'NO_AUTENTICADO', mensaje: 'Inicie sesión para continuar.' } },
}

/** Dashboard sin equipos ni alquileres: lo que responde GET /api/dashboard salvo que la prueba diga otra cosa. */
export const emptyDashboard: Dashboard = {
  equiposPorEstado: {
    disponible: 0,
    reservado: 0,
    alquilado: 0,
    en_mantenimiento: 0,
    fuera_de_servicio: 0,
  },
  vencidos: [],
  hoy: { fecha: '2026-12-08', entregas: [], devoluciones: [] },
  manana: { fecha: '2026-12-09', entregas: [], devoluciones: [] },
}

/**
 * Sustituye fetch por respuestas de la API según el método y la URL, como
 * «POST /api/auth/login». Una lista da una respuesta por llamada, en orden, y la
 * última se repite. Una petición sin respuesta definida falla la prueba. Por
 * defecto no hay sesión: GET /api/auth/yo responde 401. El dashboard, al que
 * llevan el login y muchas pruebas de navegación, responde vacío.
 */
export function mockApi(responses: Record<string, MockResponse | MockResponse[]>) {
  const allResponses: Record<string, MockResponse | MockResponse[]> = {
    'GET /api/auth/yo': noSession,
    'GET /api/dashboard': { status: 200, body: emptyDashboard },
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

/** Título del dashboard con la sesión de `account`: el saludo de la hora, como «Buenos días, Ana» (JOS-76). */
export const dashboardHeading = /^(Buenos días|Buenas tardes|Buenas noches), Ana$/

/** Opciones de cada llamada a fetch con esa URL, en orden. */
export function requestsTo(fetchSpy: MockInstance<typeof fetch>, url: string) {
  return fetchSpy.mock.calls.filter(([input]) => String(input) === url).map(([, init]) => init)
}
