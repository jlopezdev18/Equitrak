import { describe, expect, it } from 'vitest'
import { cargarConfig } from './config.ts'

describe('cargarConfig', () => {
  it('usa los valores por defecto cuando no hay variables', () => {
    expect(cargarConfig({})).toEqual({ NODE_ENV: 'development', PORT: 3000 })
  })

  it('convierte PORT a número', () => {
    expect(cargarConfig({ PORT: '8080', NODE_ENV: 'production' })).toEqual({
      NODE_ENV: 'production',
      PORT: 8080,
    })
  })

  it('rechaza una configuración inválida e indica la variable', () => {
    expect(() => cargarConfig({ PORT: 'abc' })).toThrow(/PORT/)
  })
})
