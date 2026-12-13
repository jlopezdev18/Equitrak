import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import ButtonLink from './ButtonLink.tsx'

describe('ButtonLink', () => {
  it('es un enlace a su destino con aspecto de botón', () => {
    render(
      <MemoryRouter>
        <ButtonLink to="/equipos/nuevo" variant="secondary">
          Registrar equipo
        </ButtonLink>
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'Registrar equipo' })).toHaveAttribute(
      'href',
      '/equipos/nuevo',
    )
  })
})
