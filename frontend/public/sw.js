// Service worker de Equitrak. Lo registra src/registerServiceWorker.ts, solo en producción.
//
// - Páginas: primero la red. Sin conexión, la copia de una página ya visitada o la página offline.
// - /assets/*: primero la caché. Vite pone un hash en cada nombre, así que nunca cambian.
// - /api: nunca pasa por aquí. Sus respuestas son datos privados de la sesión.
//
// Para invalidar todo lo guardado, cambiar CACHE: al activarse se borran las demás cachés.
const CACHE = 'equitrak-v1'
const OFFLINE_URL = '/offline.html'
const PRECACHE = [OFFLINE_URL, '/equitrak.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request))
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request))
  }
})

async function networkFirst(request) {
  try {
    const response = await fetch(request)
    if (response.ok) await saveCopy(request, response)
    return response
  } catch {
    return (await caches.match(request)) ?? (await caches.match(OFFLINE_URL))
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) await saveCopy(request, response)
  return response
}

async function saveCopy(request, response) {
  const cache = await caches.open(CACHE)
  await cache.put(request, response.clone())
}
