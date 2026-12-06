import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registerServiceWorker } from './registerServiceWorker.ts'

const register = vi.fn(async () => ({}))

beforeEach(() => {
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { register },
  })
})

afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker')
  vi.unstubAllEnvs()
  register.mockClear()
})

describe('registerServiceWorker', () => {
  it('registra /sw.js en producción cuando la página termina de cargar', () => {
    vi.stubEnv('PROD', true)

    registerServiceWorker()
    expect(register).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('load'))

    expect(register).toHaveBeenCalledWith('/sw.js')
  })

  it('no lo registra en desarrollo ni en las pruebas', () => {
    vi.stubEnv('PROD', false)

    registerServiceWorker()
    window.dispatchEvent(new Event('load'))

    expect(register).not.toHaveBeenCalled()
  })

  it('no falla en un navegador sin service workers', () => {
    vi.stubEnv('PROD', true)
    Reflect.deleteProperty(navigator, 'serviceWorker')

    expect(() => {
      registerServiceWorker()
      window.dispatchEvent(new Event('load'))
    }).not.toThrow()
  })
})
