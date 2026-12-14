import type { OrdenMantenimiento } from '@equitrak/shared'
import { render, screen, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TarjetaDeOrden from './TarjetaDeOrden.tsx'
import { abiertaEnLista, cerradaEnLista } from './testing.tsx'

/** Muestra la tarjeta el 13 de diciembre de 2026 a mediodía en Tegucigalpa. */
function renderTarjeta(orden: OrdenMantenimiento, props: { conEstado?: boolean } = {}) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-13T18:00:00Z'))
  const router = createMemoryRouter(
    [{ path: '/mantenimiento', element: <TarjetaDeOrden orden={orden} {...props} /> }],
    { initialEntries: ['/mantenimiento'] },
  )
  render(<RouterProvider router={router} />)
  return screen.getByRole('article', { name: `Orden n.º ${orden.id}` })
}

afterEach(() => {
  vi.useRealTimers()
})

describe('TarjetaDeOrden', () => {
  it('MAN-28: una orden abierta muestra su número, tipo, equipo, descripción, días, quién la abrió y su coste', () => {
    const tarjeta = renderTarjeta({ ...abiertaEnLista, costo: '1200.00' })
    const enTarjeta = within(tarjeta)

    expect(enTarjeta.getByRole('heading', { level: 2, name: 'Orden n.º 3' })).toBeInTheDocument()
    expect(enTarjeta.getByRole('link', { name: 'Orden n.º 3' })).toHaveAttribute(
      'href',
      '/mantenimiento/3',
    )
    expect(enTarjeta.getByText('Correctiva')).toBeInTheDocument()
    expect(enTarjeta.getByText('Excavadora CAT 320')).toBeInTheDocument()
    expect(enTarjeta.getByText('EXC-001')).toBeInTheDocument()
    expect(enTarjeta.getByText('Cambio de mangueras hidráulicas')).toBeInTheDocument()
    expect(enTarjeta.getByText('Abierta hace 6 días')).toBeInTheDocument()
    expect(enTarjeta.getByText('Apertura').nextElementSibling).toHaveTextContent('7 dic 2026')
    expect(enTarjeta.getByText('Abierta por').nextElementSibling).toHaveTextContent('Ana López')
    expect(enTarjeta.getByText('Coste anotado').nextElementSibling).toHaveTextContent('L 1,200.00')
  })

  it('MAN-28: sin coste anotado lo dice', () => {
    const tarjeta = renderTarjeta(abiertaEnLista)

    expect(within(tarjeta).getByText('Coste anotado').nextElementSibling).toHaveTextContent(
      'Sin anotar',
    )
  })

  it('MAN-29: «Cerrar orden» lleva al detalle, donde se cierra con su coste final', () => {
    const tarjeta = renderTarjeta(abiertaEnLista)

    expect(within(tarjeta).getByRole('link', { name: 'Cerrar orden n.º 3' })).toHaveAttribute(
      'href',
      '/mantenimiento/3',
    )
  })

  it('MAN-30: con 7 días abierta no avisa; con más, avisa también a los lectores de pantalla', () => {
    const enElUmbral = renderTarjeta({ ...abiertaEnLista, fechaApertura: '2026-12-06' })
    expect(within(enElUmbral).getByText('Abierta hace 7 días')).not.toHaveTextContent(
      /más de 7 días/,
    )
  })

  it('MAN-30: con 8 días abierta, el aviso dice que pasa de 7 días', () => {
    const tarjeta = renderTarjeta({ ...abiertaEnLista, fechaApertura: '2026-12-05' })

    expect(within(tarjeta).getByText(/^Abierta hace 8 días/)).toHaveTextContent(
      'Abierta hace 8 días (más de 7 días)',
    )
  })

  it('MAN-31: una orden cerrada muestra cuánto estuvo abierta, su cierre y su coste final, sin «Cerrar orden»', () => {
    const tarjeta = renderTarjeta(cerradaEnLista)
    const enTarjeta = within(tarjeta)

    expect(enTarjeta.getByText('Preventiva')).toBeInTheDocument()
    expect(enTarjeta.getByText('Estuvo abierta 2 días')).toBeInTheDocument()
    expect(enTarjeta.getByText('Apertura').nextElementSibling).toHaveTextContent('1 dic 2026')
    expect(enTarjeta.getByText('Cierre').nextElementSibling).toHaveTextContent('3 dic 2026')
    expect(enTarjeta.getByText('Coste final').nextElementSibling).toHaveTextContent('L 2,500.00')
    expect(enTarjeta.queryByRole('link', { name: /Cerrar orden/ })).not.toBeInTheDocument()
    // Una orden cerrada hace tiempo no se marca: ya no está en el taller.
    expect(enTarjeta.queryByText(/más de 7 días/)).not.toBeInTheDocument()
  })

  it('MAN-32: con conEstado, muestra también si está abierta o cerrada', () => {
    const tarjeta = renderTarjeta(cerradaEnLista, { conEstado: true })

    expect(within(tarjeta).getByText('Cerrada')).toBeInTheDocument()
  })
})
