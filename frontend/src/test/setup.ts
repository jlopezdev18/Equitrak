import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { vaciarAvisos } from '../features/layout/avisos.ts'
import { mockApi } from './api.ts'

// Ninguna prueba llega a la red: sin otra simulación, no hay sesión y cualquier
// otra petición falla con un mensaje que la nombra.
beforeEach(() => {
  mockApi({})
})

afterEach(() => {
  cleanup()
  // Los avisos viven fuera de React: sin esto, pasarían de una prueba a la siguiente.
  vaciarAvisos()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
