// Service worker de Equitrak. Lo registra src/registerServiceWorker.ts, solo en producción.
// La estrategia y la frontera offline están en el README, sección «PWA y funcionamiento offline».
//
// - Páginas: primero la red. Cada respuesta correcta de una ruta de la app es el
//   index.html de la SPA (el shell), así que se guarda como «/».
// - Sin conexión, las rutas que no necesitan la API (/, /login y /registro) abren
//   el shell guardado; las demás muestran offline.html, porque sin /api no tienen
//   sesión ni datos.
// - /assets/*: primero la caché. Vite pone un hash en cada nombre, así que nunca
//   cambian. Los del shell se guardan al instalar.
// - /api: nunca pasa por aquí. Sus respuestas son datos privados de la sesión.
//
// Para invalidar todo lo guardado, cambiar CACHE: al activarse se borran las demás cachés.
const CACHE = 'equitrak-v2'
const SHELL = '/'
const OFFLINE_URL = '/offline.html'
const PRECACHE = [OFFLINE_URL, '/equitrak.svg']

/** Rutas que funcionan sin la API: el login y el registro ya avisan si no hay conexión. */
const RUTAS_SIN_API = new Set(['/', '/login', '/registro'])

self.addEventListener('install', (event) => {
  event.waitUntil(precachear().then(() => self.skipWaiting()))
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
    event.respondWith(paginaDesdeLaRed(request, url))
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request))
  }
})

/** Guarda el shell, los assets que enlaza, la página offline y el logo. */
async function precachear() {
  const cache = await caches.open(CACHE)
  const shell = await fetch(SHELL)
  if (!shell.ok) throw new Error(`No se pudo descargar el shell: ${shell.status}`)
  const assets = assetsDelShell(await shell.clone().text())
  await cache.put(SHELL, shell)
  await cache.addAll([...PRECACHE, ...assets])
}

/** Las rutas /assets/ que enlaza el index.html compilado, sin repetir. */
function assetsDelShell(html) {
  return [...new Set(html.match(/\/assets\/[^"'\s>]+/g) ?? [])]
}

/** Una ruta de la app, no un archivo estático como /robots.txt: no tiene extensión. */
function esRutaDeLaApp(url) {
  return !/\.[a-z0-9]+$/i.test(url.pathname)
}

async function paginaDesdeLaRed(request, url) {
  try {
    const response = await fetch(request)
    if (response.ok && esRutaDeLaApp(url)) {
      const cache = await caches.open(CACHE)
      await cache.put(SHELL, response.clone())
    }
    return response
  } catch {
    const shell = RUTAS_SIN_API.has(url.pathname) ? await caches.match(SHELL) : undefined
    return shell ?? (await caches.match(OFFLINE_URL))
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) {
    const cache = await caches.open(CACHE)
    await cache.put(request, response.clone())
  }
  return response
}
