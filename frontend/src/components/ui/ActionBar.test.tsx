import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ActionBar from './ActionBar.tsx'
import Button from './Button.tsx'

describe('ActionBar', () => {
  it('agrupa las acciones del formulario con su nombre', () => {
    render(
      <form aria-label="Nueva reserva">
        <ActionBar label="Acciones de la reserva">
          <Button type="submit">Reservar</Button>
        </ActionBar>
      </form>,
    )

    const barra = screen.getByRole('group', { name: 'Acciones de la reserva' })
    expect(within(barra).getByRole('button', { name: 'Reservar' })).toHaveAttribute(
      'type',
      'submit',
    )
  })
})
