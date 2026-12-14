import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import AmountInput from './AmountInput.tsx'

describe('AmountInput', () => {
  it('muestra el prefijo «L» sin añadirlo al nombre ni al valor del campo', async () => {
    render(
      <>
        <label htmlFor="tarifa">Tarifa diaria (L)</label>
        <AmountInput id="tarifa" aria-describedby="tarifa-error" />
        <span id="tarifa-error">Por favor, ingrese la tarifa.</span>
      </>,
    )

    const tarifa = screen.getByLabelText('Tarifa diaria (L)')
    await userEvent.type(tarifa, '650.00')

    expect(tarifa).toHaveValue('650.00')
    expect(tarifa).toHaveAttribute('inputmode', 'decimal')
    expect(tarifa).toHaveAccessibleDescription('Por favor, ingrese la tarifa.')
    expect(screen.getByText('L')).toHaveAttribute('aria-hidden', 'true')
  })
})
