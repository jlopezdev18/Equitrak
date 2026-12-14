import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Link } from 'react-router'
import { describe, expect, it } from 'vitest'
import Badge from './Badge.tsx'
import CompactList, { CompactListItem } from './CompactList.tsx'

describe('CompactList', () => {
  it('lista cada registro con su enlace, sus detalles y su estado', () => {
    render(
      <MemoryRouter>
        <h2 id="ordenes">Órdenes de mantenimiento</h2>
        <CompactList aria-labelledby="ordenes">
          <CompactListItem
            title={<Link to="/mantenimiento/88">Orden n.º 88</Link>}
            aside={<Badge tone="success">Cerrada</Badge>}
          >
            Ruido en el motor
          </CompactListItem>
        </CompactList>
      </MemoryRouter>,
    )

    const lista = screen.getByRole('list', { name: 'Órdenes de mantenimiento' })
    const [orden] = within(lista).getAllByRole('listitem')
    expect(orden).toHaveTextContent('Orden n.º 88Ruido en el motorCerrada')
    expect(within(orden).getByRole('link', { name: 'Orden n.º 88' })).toHaveAttribute(
      'href',
      '/mantenimiento/88',
    )
  })
})
