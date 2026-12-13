import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import ButtonLink from './ButtonLink.tsx'
import EmptyState from './EmptyState.tsx'

describe('EmptyState', () => {
  it('explica que no hay datos y ofrece la acción para empezar', () => {
    render(
      <MemoryRouter>
        <EmptyState title="Todavía no hay clientes.">
          <p>Registre el primero para poder crear reservas.</p>
          <ButtonLink to="/clientes/nuevo">Nuevo cliente</ButtonLink>
        </EmptyState>
      </MemoryRouter>,
    )

    expect(screen.getByText('Todavía no hay clientes.')).toBeVisible()
    expect(screen.getByText('Registre el primero para poder crear reservas.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Nuevo cliente' })).toHaveAttribute(
      'href',
      '/clientes/nuevo',
    )
  })
})
