import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import Breadcrumbs from './Breadcrumbs.tsx'

function renderBreadcrumbs() {
  render(
    <MemoryRouter>
      <Breadcrumbs
        items={[
          { label: 'Equipos', to: '/equipos' },
          { label: 'Mezcladora de concreto 1 saco', to: '/equipos/12' },
          { label: 'Editar' },
        ]}
      />
    </MemoryRouter>,
  )
  return screen.getByRole('navigation', { name: 'Migas de pan' })
}

describe('Breadcrumbs', () => {
  it('enlaza cada nivel anterior a la página actual', () => {
    const nav = renderBreadcrumbs()

    expect(within(nav).getByRole('link', { name: 'Equipos' })).toHaveAttribute('href', '/equipos')
    expect(
      within(nav).getByRole('link', { name: 'Mezcladora de concreto 1 saco' }),
    ).toHaveAttribute('href', '/equipos/12')
  })

  it('marca la página actual sin enlazarla', () => {
    const nav = renderBreadcrumbs()

    expect(within(nav).queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
    expect(within(nav).getByText('Editar')).toHaveAttribute('aria-current', 'page')
  })

  it('lista los niveles en orden', () => {
    const nav = renderBreadcrumbs()

    expect(
      within(nav)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Equipos', 'Mezcladora de concreto 1 saco', 'Editar'])
  })
})
