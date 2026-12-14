import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { mockApi } from './api.ts'

// Ninguna prueba llega a la red: sin otra simulación, no hay sesión y cualquier
// otra petición falla con un mensaje que la nombra.
beforeEach(() => {
  mockApi({})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
