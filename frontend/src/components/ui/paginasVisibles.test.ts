import { describe, expect, it } from 'vitest'
import { paginasVisibles } from './paginasVisibles.ts'

describe('paginasVisibles', () => {
  it('muestra todas las páginas cuando son pocas', () => {
    expect(paginasVisibles(1, 1)).toEqual([1])
    expect(paginasVisibles(2, 3)).toEqual([1, 2, 3])
    expect(paginasVisibles(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('en la primera página muestra las tres primeras, un hueco y la última', () => {
    expect(paginasVisibles(1, 7)).toEqual([1, 2, 3, 'hueco', 7])
  })

  it('en la última página muestra la primera, un hueco y las tres últimas', () => {
    expect(paginasVisibles(10, 10)).toEqual([1, 'hueco', 8, 9, 10])
  })

  it('en medio muestra la anterior y la siguiente, con un hueco a cada lado', () => {
    expect(paginasVisibles(5, 10)).toEqual([1, 'hueco', 4, 5, 6, 'hueco', 10])
  })

  it('no deja un hueco donde falta una sola página: la muestra', () => {
    expect(paginasVisibles(3, 10)).toEqual([1, 2, 3, 4, 'hueco', 10])
  })
})
