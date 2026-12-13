import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Badge from './Badge.tsx'

describe('Badge', () => {
  it('muestra el texto del estado', () => {
    render(
      <p>
        Estado: <Badge tone="success">Disponible</Badge>
      </p>,
    )

    expect(screen.getByText('Disponible')).toBeVisible()
    expect(screen.getByText(/Estado:/)).toHaveTextContent('Estado: Disponible')
  })
})
