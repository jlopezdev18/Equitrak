import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import Badge from './Badge.tsx'
import ListaDeTarjetas, { TarjetaDeLista } from './ListaDeTarjetas.tsx'

describe('ListaDeTarjetas', () => {
  it('muestra cada registro como una tarjeta con su enlace, su estado y su monto', () => {
    render(
      <MemoryRouter>
        <ListaDeTarjetas etiqueta="Equipos">
          <TarjetaDeLista
            to="/equipos/5"
            titulo="Excavadora CAT 320"
            marca="EC"
            detalle="EXC-001 · Excavadoras"
            estado={<Badge tone="success">Disponible</Badge>}
            monto="L 4,500.00"
          />
        </ListaDeTarjetas>
      </MemoryRouter>,
    )

    const lista = screen.getByRole('list', { name: 'Equipos' })
    const [tarjeta] = within(lista).getAllByRole('listitem')
    expect(within(tarjeta).getByRole('link', { name: 'Excavadora CAT 320' })).toHaveAttribute(
      'href',
      '/equipos/5',
    )
    expect(tarjeta).toHaveTextContent('EXC-001 · Excavadoras')
    expect(within(tarjeta).getByText('Disponible')).toBeInTheDocument()
    expect(within(tarjeta).getByText('L 4,500.00')).toBeInTheDocument()
  })
})
