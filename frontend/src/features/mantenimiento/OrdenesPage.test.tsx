import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestsTo } from '../../test/api.ts'
import { simularTransicionesDeVista } from '../../test/viewTransition.ts'
import {
  abiertaEnLista,
  cerradaEnLista,
  paginaDeOrdenes,
  renderMantenimientoRoute,
} from './testing.tsx'

/** Las tarjetas (`article`) de la lista con ese nombre. */
function tarjetas(nombre: string) {
  return within(screen.getByRole('list', { name: nombre })).getAllByRole('article')
}

/** El valor de un dato de la tarjeta («Apertura», «Coste final»…). */
function dato(tarjeta: HTMLElement, termino: string) {
  return within(tarjeta).getByText(termino).nextElementSibling?.textContent
}

/** Fija hoy en el 13 de diciembre de 2026, a mediodía en Tegucigalpa. */
function hoyTrece() {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-13T18:00:00Z'))
}

const abiertas = '/api/ordenes-mantenimiento?estado=abierta'
const cerradas = '/api/ordenes-mantenimiento?estado=cerrada'
const todas = '/api/ordenes-mantenimiento'

afterEach(() => {
  vi.useRealTimers()
})

describe('Lista de órdenes de mantenimiento', () => {
  it('MAN-01: la sección Mantenimiento muestra las órdenes abiertas con su equipo y quién las abrió', async () => {
    hoyTrece()
    const { user, fetchSpy } = renderMantenimientoRoute('/dashboard', {
      [`GET ${abiertas}`]: paginaDeOrdenes([abiertaEnLista]),
    })

    await user.click(await screen.findByRole('link', { name: 'Mantenimiento' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Mantenimiento' }),
    ).toBeInTheDocument()
    const pestanas = within(screen.getByRole('navigation', { name: 'Estado de las órdenes' }))
    expect(pestanas.getByRole('link', { name: 'Abiertas' })).toHaveAttribute('aria-current', 'page')
    expect(pestanas.getByRole('link', { name: 'Cerradas' })).not.toHaveAttribute('aria-current')
    expect(screen.getByText('1 orden abierta')).toHaveAttribute('role', 'status')
    const [orden, ...otras] = tarjetas('Órdenes abiertas')
    expect(otras).toEqual([])
    expect(orden).toHaveAccessibleName('Orden n.º 3')
    const enOrden = within(orden)
    expect(enOrden.getByText('Excavadora CAT 320')).toBeInTheDocument()
    expect(enOrden.getByText('EXC-001')).toBeInTheDocument()
    expect(enOrden.getByText('Correctiva')).toBeInTheDocument()
    expect(enOrden.getByText('Cambio de mangueras hidráulicas')).toBeInTheDocument()
    expect(enOrden.getByText('Abierta hace 6 días')).toBeInTheDocument()
    expect(dato(orden, 'Apertura')).toBe('7 dic 2026')
    expect(dato(orden, 'Abierta por')).toBe('Ana López')
    expect(enOrden.getByRole('link', { name: 'Orden n.º 3' })).toHaveAttribute(
      'href',
      '/mantenimiento/3',
    )
    expect(enOrden.getByRole('link', { name: 'Cerrar orden n.º 3' })).toHaveAttribute(
      'href',
      '/mantenimiento/3',
    )
    expect(screen.getByRole('link', { name: 'Abrir orden' })).toHaveAttribute(
      'href',
      '/mantenimiento/nueva',
    )
    expect(requestsTo(fetchSpy, abiertas)).toHaveLength(1)
  })

  it('MAN-02: «Cerradas» muestra la fecha de cierre y el coste en lempiras', async () => {
    const { user } = renderMantenimientoRoute('/mantenimiento', {
      [`GET ${abiertas}`]: paginaDeOrdenes([abiertaEnLista]),
      [`GET ${cerradas}`]: paginaDeOrdenes([cerradaEnLista]),
    })

    await user.click(await screen.findByRole('link', { name: 'Cerradas' }))

    expect(await screen.findByRole('list', { name: 'Órdenes cerradas' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cerradas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText('1 orden cerrada')).toHaveAttribute('role', 'status')
    const [orden, ...otras] = tarjetas('Órdenes cerradas')
    expect(otras).toEqual([])
    expect(orden).toHaveAccessibleName('Orden n.º 2')
    const enOrden = within(orden)
    expect(enOrden.getByText('Rodo compactador')).toBeInTheDocument()
    expect(enOrden.getByText('COM-001')).toBeInTheDocument()
    expect(enOrden.getByText('Preventiva')).toBeInTheDocument()
    expect(enOrden.getByText('Cambio de aceite')).toBeInTheDocument()
    expect(dato(orden, 'Apertura')).toBe('1 dic 2026')
    expect(dato(orden, 'Cierre')).toBe('3 dic 2026')
    expect(dato(orden, 'Coste final')).toBe('L 2,500.00')
    expect(enOrden.queryByRole('link', { name: /Cerrar orden/ })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Abrir orden de mantenimiento' }),
    ).not.toBeInTheDocument()
  })

  it('MAN-03: sin órdenes abiertas lo indica, sin tarjetas', async () => {
    renderMantenimientoRoute('/mantenimiento', { [`GET ${abiertas}`]: paginaDeOrdenes([]) })

    expect(await screen.findByText('No hay órdenes abiertas.')).toHaveAttribute('role', 'status')
    expect(screen.queryByRole('list', { name: 'Órdenes abiertas' })).not.toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir orden' })).toBeInTheDocument()
    expect(screen.getByText('Sin órdenes abiertas')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir una orden' })).toHaveAttribute(
      'href',
      '/mantenimiento/nueva',
    )
  })

  it('MAN-04: pagina conservando el estado elegido', async () => {
    const { user } = renderMantenimientoRoute('/mantenimiento?estado=cerrada', {
      [`GET ${cerradas}`]: paginaDeOrdenes([cerradaEnLista], { total: 45 }),
      [`GET ${cerradas}&pagina=2`]: paginaDeOrdenes([cerradaEnLista], {
        pagina: 2,
        total: 45,
      }),
    })

    expect(await screen.findByText('Página 1 de 3')).toBeInTheDocument()
    expect(screen.getByText(/^Mostrando/)).toHaveTextContent('Mostrando 1–20 de 45')
    expect(screen.getByText('45 órdenes cerradas')).toHaveAttribute('role', 'status')
    await user.click(screen.getByRole('link', { name: 'Siguiente' }))

    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Anterior' })).toHaveAttribute(
      'href',
      '/mantenimiento?estado=cerrada',
    )
  })

  it('MAN-24: cambiar de pestaña lo hace con una transición de vista', async () => {
    const { user } = renderMantenimientoRoute('/mantenimiento', {
      [`GET ${abiertas}`]: paginaDeOrdenes([abiertaEnLista]),
      [`GET ${cerradas}`]: paginaDeOrdenes([cerradaEnLista]),
    })
    const cerradasLink = await screen.findByRole('link', { name: 'Cerradas' })
    const startViewTransition = simularTransicionesDeVista()

    await user.click(cerradasLink)

    expect(await screen.findByRole('list', { name: 'Órdenes cerradas' })).toBeInTheDocument()
    expect(startViewTransition).toHaveBeenCalled()
  })

  it('MAN-33: «Todas» pide las órdenes sin filtro de estado y marca el de cada una', async () => {
    const { user, fetchSpy } = renderMantenimientoRoute('/mantenimiento', {
      [`GET ${abiertas}`]: paginaDeOrdenes([abiertaEnLista]),
      [`GET ${todas}`]: paginaDeOrdenes([abiertaEnLista, cerradaEnLista]),
    })

    await user.click(await screen.findByRole('link', { name: 'Todas' }))

    expect(await screen.findByRole('list', { name: 'Todas las órdenes' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Todas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Abiertas' })).not.toHaveAttribute('aria-current')
    expect(screen.getByText('2 órdenes')).toHaveAttribute('role', 'status')
    const [abierta, cerrada] = tarjetas('Todas las órdenes')
    expect(abierta).toHaveAccessibleName('Orden n.º 3')
    expect(within(abierta).getByText('Abierta')).toBeInTheDocument()
    expect(within(abierta).getByRole('link', { name: 'Cerrar orden n.º 3' })).toBeInTheDocument()
    expect(cerrada).toHaveAccessibleName('Orden n.º 2')
    expect(within(cerrada).getByText('Cerrada')).toBeInTheDocument()
    expect(within(cerrada).queryByRole('link', { name: /Cerrar orden/ })).not.toBeInTheDocument()
    expect(requestsTo(fetchSpy, todas)).toHaveLength(1)
  })

  it('MAN-33: «Todas» pagina conservando la pestaña', async () => {
    const { user } = renderMantenimientoRoute('/mantenimiento?estado=todas', {
      [`GET ${todas}`]: paginaDeOrdenes([abiertaEnLista], { total: 45 }),
      [`GET ${todas}?pagina=2`]: paginaDeOrdenes([cerradaEnLista], { pagina: 2, total: 45 }),
    })

    expect(await screen.findByText('45 órdenes')).toHaveAttribute('role', 'status')
    await user.click(screen.getByRole('link', { name: 'Siguiente' }))

    expect(await screen.findByRole('article', { name: 'Orden n.º 2' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Todas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Anterior' })).toHaveAttribute(
      'href',
      '/mantenimiento?estado=todas',
    )
  })

  it('MAN-33: sin ninguna orden, «Todas» lo indica y ofrece abrir una', async () => {
    renderMantenimientoRoute('/mantenimiento?estado=todas', {
      [`GET ${todas}`]: paginaDeOrdenes([]),
    })

    expect(await screen.findByText('No hay órdenes.')).toHaveAttribute('role', 'status')
    expect(screen.getByText('Sin órdenes')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir una orden' })).toHaveAttribute(
      'href',
      '/mantenimiento/nueva',
    )
  })

  it('MAN-34: la tarjeta punteada del final abre una orden nueva', async () => {
    renderMantenimientoRoute('/mantenimiento', {
      [`GET ${abiertas}`]: paginaDeOrdenes([abiertaEnLista]),
    })

    const lista = await screen.findByRole('list', { name: 'Órdenes abiertas' })
    const elementos = within(lista).getAllByRole('listitem')
    expect(
      within(elementos[elementos.length - 1]).getByRole('link', {
        name: 'Abrir orden de mantenimiento',
      }),
    ).toHaveAttribute('href', '/mantenimiento/nueva')
  })
})
