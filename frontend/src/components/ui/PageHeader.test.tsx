import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import ButtonLink from './ButtonLink.tsx'
import PageHeader from './PageHeader.tsx'

describe('PageHeader', () => {
  it('muestra el título de la página, su descripción y sus acciones', () => {
    render(
      <MemoryRouter>
        <PageHeader title="Equipos" description="84 equipos registrados en 9 categorías.">
          <ButtonLink to="/equipos/nuevo" variant="accent">
            Registrar equipo
          </ButtonLink>
        </PageHeader>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Equipos' })).toBeInTheDocument()
    expect(screen.getByText('84 equipos registrados en 9 categorías.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Registrar equipo' })).toBeInTheDocument()
  })

  it('no deja una descripción vacía', () => {
    render(<PageHeader title="Reportes" />)

    expect(screen.getByRole('banner')).toHaveTextContent(/^Reportes$/)
  })

  it('muestra las migas de pan antes del título', () => {
    render(
      <MemoryRouter>
        <PageHeader
          title="Mezcladora de concreto 1 saco"
          breadcrumbs={[
            { label: 'Equipos', to: '/equipos' },
            { label: 'Mezcladora de concreto 1 saco' },
          ]}
        />
      </MemoryRouter>,
    )

    const migas = screen.getByRole('navigation', { name: 'Migas de pan' })
    const titulo = screen.getByRole('heading', { level: 1, name: 'Mezcladora de concreto 1 saco' })
    expect(within(migas).getByRole('link', { name: 'Equipos' })).toHaveAttribute('href', '/equipos')
    expect(migas.compareDocumentPosition(titulo)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})
