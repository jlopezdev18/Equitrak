import type { Alquiler } from '@equitrak/shared'
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { alquiler, bodiesSentTo, renderAlquileresRoute } from './testing.tsx'

const URL_CANCELACION = '/api/alquileres/12/cancelacion'

const cancelado: Alquiler = {
  ...alquiler,
  estado: 'cancelado',
  lineas: alquiler.lineas.map((linea) => ({ ...linea, estado: 'cancelada' })),
}

const entregado: Alquiler = {
  ...alquiler,
  estado: 'entregado',
  lineas: [{ ...alquiler.lineas[0], estado: 'entregada' }, alquiler.lineas[1]],
}

/** Texto del estado del alquiler en la ficha del detalle. */
function estadoEnLaFicha() {
  const estado = screen.getAllByRole('term').find(({ textContent }) => textContent === 'Estado')
  return estado?.nextElementSibling?.textContent
}

describe('Cancelar una reserva', () => {
  it('CAN-01: «Cancelar reserva» pide confirmación sin llamar a la API', async () => {
    const { user, fetchSpy } = renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': { status: 200, body: alquiler },
    })

    await user.click(await screen.findByRole('button', { name: 'Cancelar reserva' }))

    const confirmacion = screen.getByRole('group', { name: 'Confirmar la cancelación' })
    expect(confirmacion).toHaveTextContent(
      'Las 2 líneas del alquiler quedarán canceladas y sus fechas, libres para otras reservas.',
    )
    expect(
      within(confirmacion).getByRole('button', { name: 'Confirmar cancelación' }),
    ).toHaveFocus()
    expect(bodiesSentTo(fetchSpy, URL_CANCELACION)).toEqual([])
  })

  it('CAN-02: «Mantener reserva» cierra la confirmación y devuelve el foco', async () => {
    const { user, fetchSpy } = renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': { status: 200, body: alquiler },
    })

    await user.click(await screen.findByRole('button', { name: 'Cancelar reserva' }))
    await user.click(screen.getByRole('button', { name: 'Mantener reserva' }))

    expect(
      screen.queryByRole('group', { name: 'Confirmar la cancelación' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar reserva' })).toHaveFocus()
    expect(bodiesSentTo(fetchSpy, URL_CANCELACION)).toEqual([])
  })

  it('CAN-03: al confirmar, el alquiler queda «Cancelado» con sus líneas canceladas', async () => {
    const { user, fetchSpy } = renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': [
        { status: 200, body: alquiler },
        { status: 200, body: cancelado },
      ],
      [`POST ${URL_CANCELACION}`]: { status: 200, body: cancelado },
    })

    await user.click(await screen.findByRole('button', { name: 'Cancelar reserva' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar cancelación' }))

    expect(await screen.findByText('Reserva cancelada.')).toHaveAttribute('role', 'status')
    expect(bodiesSentTo(fetchSpy, URL_CANCELACION)).toHaveLength(1)
    await waitFor(() => expect(estadoEnLaFicha()).toBe('Cancelado'))
    const tabla = screen.getByRole('table', { name: 'Líneas del alquiler' })
    expect(within(tabla).getAllByText('Cancelada')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Cancelar reserva' })).not.toBeInTheDocument()
  })

  it.each([
    ['entregado', entregado],
    ['cancelado', cancelado],
  ])('CAN-04: un alquiler %s no muestra «Cancelar reserva»', async (estado, body) => {
    renderAlquileresRoute('/alquileres/12', { 'GET /api/alquileres/12': { status: 200, body } })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alquiler n.º 12' }),
    ).toBeInTheDocument()
    expect(estadoEnLaFicha()).toBe(estado === 'entregado' ? 'Entregado' : 'Cancelado')
    expect(screen.queryByRole('button', { name: 'Cancelar reserva' })).not.toBeInTheDocument()
  })

  it('CAN-05: si la API la rechaza con 409, muestra el aviso y el estado actualizado', async () => {
    const { user } = renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': [
        { status: 200, body: alquiler },
        { status: 200, body: entregado },
      ],
      [`POST ${URL_CANCELACION}`]: {
        status: 409,
        body: {
          error: {
            codigo: 'ALQUILER_CON_ENTREGAS',
            mensaje: 'No se puede cancelar: alguna línea del alquiler ya se entregó.',
          },
        },
      },
    })

    await user.click(await screen.findByRole('button', { name: 'Cancelar reserva' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar cancelación' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se puede cancelar: alguna línea del alquiler ya se entregó.',
    )
    await waitFor(() => expect(estadoEnLaFicha()).toBe('Entregado'))
    expect(screen.queryByRole('button', { name: 'Cancelar reserva' })).not.toBeInTheDocument()
  })

  it('CAN-06: sin conexión muestra el aviso y la reserva sigue igual', async () => {
    const { user } = renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': { status: 200, body: alquiler },
      [`POST ${URL_CANCELACION}`]: 'offline',
    })

    await user.click(await screen.findByRole('button', { name: 'Cancelar reserva' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar cancelación' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor.',
    )
    expect(estadoEnLaFicha()).toBe('Reservado')
    // La confirmación sigue abierta para reintentar o mantener la reserva.
    expect(screen.getByRole('button', { name: 'Confirmar cancelación' })).toBeEnabled()
  })
})
