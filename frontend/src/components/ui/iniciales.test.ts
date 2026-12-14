import { describe, expect, it } from 'vitest'
import { iniciales } from './iniciales.ts'

describe('iniciales', () => {
  it('toma la primera letra de las dos primeras palabras con significado', () => {
    expect(iniciales('Excavadora CAT 320')).toBe('EC')
    expect(iniciales('Mezcladora de concreto')).toBe('MC')
    expect(iniciales('ana reyes')).toBe('AR')
  })

  it('con una sola palabra larga toma sus dos primeras letras', () => {
    expect(iniciales('Andamio')).toBe('AN')
    expect(iniciales('Generador 5.5 kW')).toBe('GE')
    expect(iniciales('Li Wu')).toBe('LW')
    expect(iniciales('  ')).toBe('')
  })
})
