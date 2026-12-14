import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import Badge from './Badge.tsx'
import ButtonLink from './ButtonLink.tsx'
import SummaryHeader, { SummaryFact } from './SummaryHeader.tsx'

/** Pares término-definición de la cabecera, en orden. */
function terminos() {
  return screen
    .getAllByRole('term')
    .map((term) => [term.textContent, term.nextElementSibling?.textContent])
}

function renderResumen() {
  render(
    <MemoryRouter>
      <SummaryHeader
        title="Mezcladora de concreto 1 saco"
        status={<Badge tone="info">Alquilado</Badge>}
        subtitle="EQ-0012 · Registrado el 4 de marzo de 2025"
        actions={<ButtonLink to="/equipos/12/editar">Editar</ButtonLink>}
      >
        <SummaryFact label="Categoría">Concreto</SummaryFact>
        <SummaryFact label="Tarifa diaria">L 650.00</SummaryFact>
      </SummaryHeader>
    </MemoryRouter>,
  )
}

describe('SummaryHeader', () => {
  it('muestra el nombre como título de la página, con su subtítulo y sus acciones', () => {
    renderResumen()

    expect(
      screen.getByRole('heading', { level: 1, name: 'Mezcladora de concreto 1 saco' }),
    ).toBeInTheDocument()
    expect(screen.getByText('EQ-0012 · Registrado el 4 de marzo de 2025')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Editar' })).toHaveAttribute(
      'href',
      '/equipos/12/editar',
    )
  })

  it('nombra el estado para los lectores de pantalla y luego los datos clave', () => {
    renderResumen()

    expect(terminos()).toEqual([
      ['Estado', 'Alquilado'],
      ['Categoría', 'Concreto'],
      ['Tarifa diaria', 'L 650.00'],
    ])
    expect(screen.getByText('Estado', { selector: 'dt' })).toHaveClass('visually-hidden')
  })

  it('sin datos clave ni acciones no deja listas ni contenedores vacíos', () => {
    render(<SummaryHeader title="Alquiler n.º 12" status="Reservado" />)

    const cabecera = screen.getByRole('heading', { level: 1 }).closest('header')
    if (!cabecera) throw new Error('No hay cabecera.')
    expect(within(cabecera).getAllByRole('term')).toHaveLength(1)
    expect(cabecera).toHaveTextContent(/^Alquiler n\.º 12EstadoReservado$/)
  })
})
