import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { requestsTo } from '../../test/api.ts'
import { simularTransicionesDeVista } from '../../test/viewTransition.ts'
import {
  abiertaEnLista,
  cerradaEnLista,
  paginaDeOrdenes,
  renderMantenimientoRoute,
} from './testing.tsx'

/** Texto de las celdas de cada fila de la tabla, sin la de los encabezados. */
function filas(nombre: string) {
  return within(screen.getByRole('table', { name: nombre }))
    .getAllByRole('row')
    .slice(1)
    .map((fila) =>
      within(fila)
        .getAllByRole('cell')
        .map(({ textContent }) => textContent),
    )
}

const abiertas = '/api/ordenes-mantenimiento?estado=abierta'
const cerradas = '/api/ordenes-mantenimiento?estado=cerrada'

describe('Lista de órdenes de mantenimiento', () => {
  it('MAN-01: la sección Mantenimiento muestra las órdenes abiertas con su equipo y quién las abrió', async () => {
    const { user, fetchSpy } = renderMantenimientoRoute('/dashboard', {
      [`GET ${abiertas}`]: paginaDeOrdenes([abiertaEnLista]),
    })

    await user.click(await screen.findByRole('link', { name: 'Mantenimiento' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Mantenimiento' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abiertas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Cerradas' })).not.toHaveAttribute('aria-current')
    expect(screen.getByText('1 orden abierta')).toHaveAttribute('role', 'status')
    expect(filas('Órdenes abiertas')).toEqual([
      [
        'n.º 3',
        'EXC-001 · Excavadora CAT 320',
        'Correctiva',
        'Cambio de mangueras hidráulicas',
        '7 dic 2026',
        'Ana López',
      ],
    ])
    expect(screen.getByRole('link', { name: 'n.º 3' })).toHaveAttribute('href', '/mantenimiento/3')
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

    expect(await screen.findByRole('table', { name: 'Órdenes cerradas' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cerradas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText('1 orden cerrada')).toHaveAttribute('role', 'status')
    expect(filas('Órdenes cerradas')).toEqual([
      [
        'n.º 2',
        'COM-001 · Rodo compactador',
        'Preventiva',
        'Cambio de aceite',
        '1 dic 2026',
        '3 dic 2026',
        'L 2,500.00',
      ],
    ])
  })

  it('MAN-03: sin órdenes abiertas lo indica, sin tabla', async () => {
    renderMantenimientoRoute('/mantenimiento', { [`GET ${abiertas}`]: paginaDeOrdenes([]) })

    expect(await screen.findByText('No hay órdenes abiertas.')).toHaveAttribute('role', 'status')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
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

    expect(await screen.findByRole('table', { name: 'Órdenes cerradas' })).toBeInTheDocument()
    expect(startViewTransition).toHaveBeenCalled()
  })
})
