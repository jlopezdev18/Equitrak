import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Avisos from './Avisos.tsx'
import { avisar, DURACION_DEL_AVISO } from './avisos.ts'

afterEach(() => {
  vi.useRealTimers()
})

/**
 * Controla el cierre automático de los avisos. El reloj avanza también solo,
 * porque user-event espera con `setTimeout` entre sus eventos.
 */
function usarRelojFalso() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true })
}

/** Muestra la región de avisos con un botón que conserva el foco, como el de una acción. */
function renderAvisos() {
  const onFocoLibre = vi.fn()
  render(
    <MemoryRouter>
      <button type="button">Guardar</button>
      <Avisos onFocoLibre={onFocoLibre} />
    </MemoryRouter>,
  )
  return { region: screen.getByRole('status', { name: 'Avisos' }), onFocoLibre }
}

describe('Avisos', () => {
  it('AVI-03: anuncia el aviso en una región aria-live «polite» sin mover el foco', () => {
    const { region } = renderAvisos()
    const guardar = screen.getByRole('button', { name: 'Guardar' })
    guardar.focus()

    act(() => avisar({ mensaje: 'Pago registrado.' }))

    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toHaveTextContent('Pago registrado.')
    expect(guardar).toHaveFocus()
  })

  it('AVI-04: lleva el enlace «Ver» a lo que se guardó', () => {
    const { region } = renderAvisos()

    act(() =>
      avisar({
        mensaje: 'Devolución registrada.',
        enlace: { to: '/facturas/5', descripcion: 'la factura EQ-000001' },
      }),
    )

    const ver = within(region).getByRole('link', { name: 'Ver la factura EQ-000001' })
    expect(ver).toHaveAttribute('href', '/facturas/5')
    expect(ver).toHaveTextContent(/^Ver/)
  })

  it('AVI-05: se cierra con su botón y devuelve el foco al contenido', async () => {
    const user = userEvent.setup()
    const { region, onFocoLibre } = renderAvisos()
    act(() => avisar({ mensaje: 'Orden cerrada.' }))

    await user.click(within(region).getByRole('button', { name: 'Cerrar el aviso' }))

    expect(region).toBeEmptyDOMElement()
    expect(onFocoLibre).toHaveBeenCalledOnce()
  })

  it('AVI-06: se cierra solo pasado su tiempo', () => {
    usarRelojFalso()
    const { region } = renderAvisos()
    act(() => avisar({ mensaje: 'Reserva creada.' }))

    act(() => vi.advanceTimersByTime(DURACION_DEL_AVISO - 1))
    expect(region).toHaveTextContent('Reserva creada.')
    act(() => vi.advanceTimersByTime(1))
    expect(region).toBeEmptyDOMElement()
  })

  it('AVI-07: espera mientras el foco está en el aviso y vuelve a contar al salir', () => {
    usarRelojFalso()
    const { region } = renderAvisos()
    act(() =>
      avisar({
        mensaje: 'Pago registrado.',
        enlace: { to: '/facturas/5', descripcion: 'el pago' },
      }),
    )
    const ver = within(region).getByRole('link', { name: 'Ver el pago' })

    act(() => ver.focus())
    act(() => vi.advanceTimersByTime(DURACION_DEL_AVISO * 2))
    expect(region).toHaveTextContent('Pago registrado.')

    act(() => screen.getByRole('button', { name: 'Guardar' }).focus())
    act(() => vi.advanceTimersByTime(DURACION_DEL_AVISO))
    expect(region).toBeEmptyDOMElement()
  })

  it('AVI-07: espera mientras el puntero está sobre el aviso', async () => {
    usarRelojFalso()
    const user = userEvent.setup()
    const { region } = renderAvisos()
    act(() => avisar({ mensaje: 'Factura anulada.' }))

    await user.hover(within(region).getByText('Factura anulada.'))
    act(() => vi.advanceTimersByTime(DURACION_DEL_AVISO * 2))
    expect(region).toHaveTextContent('Factura anulada.')

    await user.unhover(within(region).getByText('Factura anulada.'))
    act(() => vi.advanceTimersByTime(DURACION_DEL_AVISO))
    expect(region).toBeEmptyDOMElement()
  })

  it('AVI-08: muestra los avisos más recientes, como mucho tres', () => {
    const { region } = renderAvisos()

    act(() => {
      for (const n of [1, 2, 3, 4]) avisar({ mensaje: `Aviso ${n}.` })
    })

    expect(region).not.toHaveTextContent('Aviso 1.')
    expect(region).toHaveTextContent('Aviso 2.Aviso 3.Aviso 4.')
  })
})
