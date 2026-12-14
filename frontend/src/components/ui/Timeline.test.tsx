import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Timeline, { TimelineItem } from './Timeline.tsx'

describe('Timeline', () => {
  it('es una lista ordenada con su nombre, de un elemento por cambio', () => {
    render(
      <>
        <h2 id="historial">Historial de estado</h2>
        <Timeline aria-labelledby="historial">
          <TimelineItem
            tone="info"
            title="Alquilado"
            dateTime="2026-12-10T14:05:00.000Z"
            time="10 dic 2026, 8:05 a. m."
            author="Ana Martínez"
          >
            Entregado en la obra Las Lomas
          </TimelineItem>
          <TimelineItem
            tone="success"
            title="Disponible"
            dateTime="2026-11-28T17:15:00.000Z"
            time="28 nov 2026, 11:15 a. m."
          />
        </Timeline>
      </>,
    )

    const lista = screen.getByRole('list', { name: 'Historial de estado' })
    expect(lista.tagName).toBe('OL')
    const [primero, segundo] = within(lista).getAllByRole('listitem')
    expect(primero).toHaveTextContent(
      'AlquiladoEntregado en la obra Las Lomas10 dic 2026, 8:05 a. m. · por Ana Martínez',
    )
    expect(within(primero).getByText('10 dic 2026, 8:05 a. m.')).toHaveAttribute(
      'datetime',
      '2026-12-10T14:05:00.000Z',
    )
    expect(segundo).toHaveTextContent(/^Disponible28 nov 2026, 11:15 a\. m\.$/)
  })
})
