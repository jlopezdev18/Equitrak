import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import VisuallyHidden from './VisuallyHidden.tsx'

describe('VisuallyHidden', () => {
  it('completa el nombre accesible sin mostrarse', () => {
    render(
      <button type="button">
        Quitar <VisuallyHidden>la línea 1</VisuallyHidden>
      </button>,
    )

    expect(screen.getByRole('button', { name: 'Quitar la línea 1' })).toBeInTheDocument()
    expect(screen.getByText('la línea 1')).toHaveClass('visually-hidden')
  })
})
