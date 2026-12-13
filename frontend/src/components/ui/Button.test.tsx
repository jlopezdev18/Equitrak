import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import Button from './Button.tsx'

describe('Button', () => {
  it('muestra un botón con su nombre y su tipo', () => {
    render(
      <Button type="submit" variant="accent">
        Crear reserva
      </Button>,
    )

    expect(screen.getByRole('button', { name: 'Crear reserva' })).toHaveAttribute('type', 'submit')
  })

  it('avisa del clic a su manejador', async () => {
    const onClick = vi.fn()
    render(
      <Button type="button" onClick={onClick}>
        Guardar
      </Button>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(onClick).toHaveBeenCalledOnce()
  })

  it('no responde mientras está deshabilitado', async () => {
    const onClick = vi.fn()
    render(
      <Button type="button" variant="danger" disabled onClick={onClick}>
        Dar de baja
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Dar de baja' })
    await userEvent.click(button)

    expect(button).toBeDisabled()
    expect(onClick).not.toHaveBeenCalled()
  })
})
