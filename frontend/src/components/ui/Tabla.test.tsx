import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Badge from './Badge.tsx'
import Tabla, { CeldaPrincipal } from './Tabla.tsx'

describe('Tabla', () => {
  it('es una región desplazable con nombre que contiene la tabla con su título', () => {
    render(
      <Tabla etiqueta="Lista de equipos" titulo="Equipos">
        <thead>
          <tr>
            <th scope="col">Equipo</th>
            <th scope="col">Estado</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <CeldaPrincipal marca="EC" codigo="EXC-001">
              <a href="/equipos/5">Excavadora CAT 320</a>
            </CeldaPrincipal>
            <td>
              <Badge tone="success">Disponible</Badge>
            </td>
          </tr>
        </tbody>
      </Tabla>,
    )

    const region = screen.getByRole('region', { name: 'Lista de equipos' })
    expect(region).toHaveAttribute('tabindex', '0')
    const tabla = within(region).getByRole('table', { name: 'Equipos' })
    const [, fila] = within(tabla).getAllByRole('row')
    expect(within(fila).getByRole('rowheader')).toHaveAccessibleName('Excavadora CAT 320 EXC-001')
    expect(within(fila).getByRole('link', { name: 'Excavadora CAT 320' })).toHaveAttribute(
      'href',
      '/equipos/5',
    )
    expect(within(fila).getByRole('cell')).toHaveTextContent('Disponible')
  })
})
