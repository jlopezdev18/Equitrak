import { describe, expect, it } from 'vitest'
import { marcasDelEje } from './escala.ts'

describe('marcasDelEje', () => {
  it('reparte la escala en cuatro tramos redondos que llegan al máximo', () => {
    expect(marcasDelEje(13800).map(({ valor }) => valor)).toEqual([0, 5000, 10000, 15000, 20000])
    expect(marcasDelEje(241600).map(({ valor }) => valor)).toEqual([
      0, 100000, 200000, 300000, 400000,
    ])
    expect(marcasDelEje(80).map(({ valor }) => valor)).toEqual([0, 20, 40, 60, 80])
    expect(marcasDelEje(900).map(({ valor }) => valor)).toEqual([0, 250, 500, 750, 1000])
  })

  it('escribe las cifras completas por debajo de 10,000', () => {
    expect(marcasDelEje(3000).map(({ texto }) => texto)).toEqual([
      'L 0',
      'L 1,000',
      'L 2,000',
      'L 3,000',
      'L 4,000',
    ])
  })

  it('abrevia todas las marcas de un eje que llega a 10,000 o al millón', () => {
    expect(marcasDelEje(13800).map(({ texto }) => texto)).toEqual([
      'L 0',
      'L 5 k',
      'L 10 k',
      'L 15 k',
      'L 20 k',
    ])
    expect(marcasDelEje(1900000).map(({ texto }) => texto)).toEqual([
      'L 0',
      'L 0.5 M',
      'L 1 M',
      'L 1.5 M',
      'L 2 M',
    ])
  })

  it('sin importes, usa una escala mínima', () => {
    expect(marcasDelEje(0).map(({ valor }) => valor)).toEqual([0, 1, 2, 3, 4])
  })
})
