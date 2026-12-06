import { beforeEach, describe, expect, it, vi } from 'vitest'
import offlineHtml from '../public/offline.html?raw'
import serviceWorkerSource from '../public/sw.js?raw'

const origin = 'https://equitrak-xi.vercel.app'

interface FakeRequest {
  url: string
  method: string
  mode: string
}

interface FakeResponse {
  body: string
  ok: boolean
  clone: () => FakeResponse
}

type Listener = (event: unknown) => void

function response(body: string, ok = true): FakeResponse {
  return { body, ok, clone: () => response(body, ok) }
}

function request(path: string, { method = 'GET', mode = 'cors' } = {}): FakeRequest {
  return { url: new URL(path, origin).href, method, mode }
}

/** Caché en memoria con la parte de la Cache Storage API que usa sw.js. */
function createCaches() {
  const stores = new Map<string, Map<string, FakeResponse>>()
  const key = (input: FakeRequest | string) =>
    new URL(typeof input === 'string' ? input : input.url, origin).href

  async function open(name: string) {
    const store = stores.get(name) ?? new Map<string, FakeResponse>()
    stores.set(name, store)
    return {
      put: async (input: FakeRequest | string, value: FakeResponse) => {
        store.set(key(input), value)
      },
      addAll: async (paths: string[]) => {
        for (const path of paths) store.set(key(path), response(`precache ${path}`))
      },
    }
  }

  return {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (input: FakeRequest | string) => {
      for (const store of stores.values()) {
        const found = store.get(key(input))
        if (found) return found
      }
      return undefined
    },
    cachedUrls: () => [...stores.values()].flatMap((store) => [...store.keys()]),
  }
}

let caches: ReturnType<typeof createCaches>
let network: ReturnType<typeof vi.fn<(input: FakeRequest) => Promise<FakeResponse>>>
let listeners: Map<string, Listener>

/** Ejecuta sw.js con un `self`, `caches` y `fetch` simulados. */
function loadServiceWorker() {
  listeners = new Map()
  const self = {
    location: { origin },
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  }
  new Function('self', 'caches', 'fetch', serviceWorkerSource)(self, caches, network)
}

function dispatchLifecycle(type: 'install' | 'activate') {
  let pending: Promise<unknown> = Promise.resolve()
  listeners.get(type)?.({ waitUntil: (promise: Promise<unknown>) => (pending = promise) })
  return pending
}

/** Lanza un evento fetch y devuelve la respuesta del service worker, o null si no responde. */
async function dispatchFetch(input: FakeRequest): Promise<FakeResponse | null> {
  let answer: Promise<FakeResponse> | null = null
  listeners.get('fetch')?.({
    request: input,
    respondWith: (promise: Promise<FakeResponse>) => (answer = promise),
  })
  return answer
}

beforeEach(async () => {
  caches = createCaches()
  network = vi.fn(async (input: FakeRequest) => response(`red ${new URL(input.url).pathname}`))
  loadServiceWorker()
  await dispatchLifecycle('install')
})

describe('service worker', () => {
  it('guarda la página offline al instalarse', async () => {
    expect(caches.cachedUrls()).toContain(`${origin}/offline.html`)
  })

  it.each([
    request('/api/auth/yo'),
    request('/api/auth/yo', { mode: 'navigate' }),
    request('/api'),
    request('/api/auth/login', { method: 'POST' }),
  ])('nunca responde ni guarda $method $url', async (apiRequest) => {
    expect(await dispatchFetch(apiRequest)).toBeNull()
    expect(caches.cachedUrls().some((url) => url.includes('/api'))).toBe(false)
  })

  it('sin conexión tampoco responde /api desde la caché', async () => {
    network.mockRejectedValue(new TypeError('Failed to fetch'))

    expect(await dispatchFetch(request('/api/auth/yo'))).toBeNull()
  })

  it('carga las páginas de la red primero y guarda una copia', async () => {
    const page = await dispatchFetch(request('/login', { mode: 'navigate' }))

    expect(page?.body).toBe('red /login')
    expect(caches.cachedUrls()).toContain(`${origin}/login`)
  })

  it('no guarda una página que respondió con error', async () => {
    network.mockResolvedValue(response('no encontrada', false))

    await dispatchFetch(request('/no-existe', { mode: 'navigate' }))

    expect(caches.cachedUrls()).not.toContain(`${origin}/no-existe`)
  })

  it('sin conexión abre la copia de una página ya visitada', async () => {
    await dispatchFetch(request('/login', { mode: 'navigate' }))
    network.mockRejectedValue(new TypeError('Failed to fetch'))

    const page = await dispatchFetch(request('/login', { mode: 'navigate' }))

    expect(page?.body).toBe('red /login')
  })

  it('sin conexión muestra la página offline en una página sin copia', async () => {
    network.mockRejectedValue(new TypeError('Failed to fetch'))

    const page = await dispatchFetch(request('/dashboard', { mode: 'navigate' }))

    expect(page?.body).toBe('precache /offline.html')
  })

  it('sirve los assets con hash desde la caché después de la primera descarga', async () => {
    await dispatchFetch(request('/assets/index-abc123.js'))
    network.mockRejectedValue(new TypeError('Failed to fetch'))

    const asset = await dispatchFetch(request('/assets/index-abc123.js'))

    expect(asset?.body).toBe('red /assets/index-abc123.js')
    expect(network).toHaveBeenCalledTimes(1)
  })

  it('no intercepta otros orígenes', async () => {
    expect(await dispatchFetch(request('https://fonts.example.com/inter.woff2'))).toBeNull()
  })

  it('borra las cachés de versiones anteriores al activarse', async () => {
    await (await caches.open('equitrak-antigua')).put('/viejo.js', response('viejo'))

    await dispatchLifecycle('activate')

    expect(await caches.keys()).not.toContain('equitrak-antigua')
    expect(caches.cachedUrls()).toContain(`${origin}/offline.html`)
  })
})

describe('página offline', () => {
  it('explica que no hay conexión y permite reintentar', () => {
    const page = new DOMParser().parseFromString(offlineHtml, 'text/html')

    expect(page.documentElement.lang).toBe('es')
    expect(page.title).toBe('Sin conexión — Equitrak')
    expect(page.querySelector('h1')?.textContent).toBe('Sin conexión')
    expect(page.querySelector('a[href="/"]')?.textContent).toBe('Reintentar')
  })
})
