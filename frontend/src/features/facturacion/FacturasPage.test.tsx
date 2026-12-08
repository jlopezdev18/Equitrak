import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { requestsTo } from '../../test/api.ts'
import {
  admin,
  anuladaEnLista,
  paginaDeFacturas,
  renderFacturacionRoute,
  vigenteEnLista,
} from './testing.tsx'

describe('Lista de facturas', () => {
  it('FAC-01: muestra cada factura con su número, su cliente, su alquiler, su total y si está anulada', async () => {
    renderFacturacionRoute('/facturas', {
      'GET /api/facturas': paginaDeFacturas([vigenteEnLista, anuladaEnLista]),
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'Facturas' })).toBeInTheDocument()
    expect(screen.getByText('2 facturas')).toHaveAttribute('role', 'status')
    const tabla = screen.getByRole('table', { name: 'Facturas emitidas' })
    const [, vigente, anulada] = within(tabla).getAllByRole('row')
    expect(
      within(vigente)
        .getAllByRole('cell')
        .map((celda) => celda.textContent),
    ).toEqual([
      'EQ-000123',
      '7 dic 2026',
      'Constructora Lempira',
      'n.º 12',
      'L 23,634.23',
      'Vigente',
    ])
    expect(within(vigente).getByRole('link', { name: 'EQ-000123' })).toHaveAttribute(
      'href',
      '/facturas/4',
    )
    expect(within(vigente).getByRole('link', { name: 'n.º 12' })).toHaveAttribute(
      'href',
      '/alquileres/12',
    )
    expect(anulada).toHaveTextContent('Anulada')
  })

  it('FAC-02: sin facturas, explica cuándo se emiten', async () => {
    renderFacturacionRoute('/facturas', { 'GET /api/facturas': paginaDeFacturas([]) })

    expect(
      await screen.findByText(
        'Aún no hay facturas. Se emiten al registrar la devolución de la última línea de un alquiler.',
      ),
    ).toHaveAttribute('role', 'status')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('FAC-03: pagina la lista y conserva la página en la URL', async () => {
    const { user, router, fetchSpy } = renderFacturacionRoute('/facturas', {
      'GET /api/facturas': paginaDeFacturas([vigenteEnLista], { total: 21 }),
      'GET /api/facturas?pagina=2': paginaDeFacturas([anuladaEnLista], { pagina: 2, total: 21 }),
    })

    await user.click(await screen.findByRole('link', { name: 'Siguiente' }))

    expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?pagina=2')
    expect(requestsTo(fetchSpy, '/api/facturas?pagina=2')).toHaveLength(1)
  })

  it('FAC-04: el admin ve el enlace a la tasa de ISV; un empleado no', async () => {
    renderFacturacionRoute(
      '/facturas',
      { 'GET /api/facturas': paginaDeFacturas([vigenteEnLista]) },
      admin,
    )

    expect(await screen.findByRole('link', { name: 'Tasa de ISV' })).toHaveAttribute(
      'href',
      '/facturas/tasa-isv',
    )
  })

  it('FAC-04: un empleado no ve el enlace a la tasa de ISV', async () => {
    renderFacturacionRoute('/facturas', {
      'GET /api/facturas': paginaDeFacturas([vigenteEnLista]),
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'Facturas' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Tasa de ISV' })).not.toBeInTheDocument()
  })
})
