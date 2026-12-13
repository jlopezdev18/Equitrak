import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Card from './Card.tsx'

describe('Card', () => {
  it('es una región nombrada por su encabezado', () => {
    render(
      <Card aria-labelledby="inventario">
        <h2 id="inventario">Inventario</h2>
        <p>84 equipos</p>
      </Card>,
    )

    expect(screen.getByRole('region', { name: 'Inventario' })).toHaveTextContent('84 equipos')
  })
})
