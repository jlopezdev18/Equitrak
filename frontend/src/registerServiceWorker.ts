/**
 * Registra public/sw.js, que deja abrir la app sin conexión. Solo en producción:
 * en `npm run dev` y en Vitest guardaría en caché código que cambia en cada edición.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  // Después de la carga, para no competir con los recursos de la primera vista.
  window.addEventListener(
    'load',
    () => {
      // Sin service worker la app funciona igual, solo que no abre sin conexión.
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    },
    { once: true },
  )
}
