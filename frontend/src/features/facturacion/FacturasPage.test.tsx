import type { ResumenFactura } from '@equitrak/shared'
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

/** Factura vigente pagada del todo: su saldo es 0. */
const pagadaEnLista: ResumenFactura = {
  ...vigenteEnLista,
  id: 5,
  numero: 'EQ-000124',
  saldo: '0.00',
  pagada: true,
}

describe('Lista de facturas: saldo y filtro por pago', () => {
  it('FAC-14: muestra el saldo de cada factura, y la de saldo 0 como «Pagada»', async () => {
    renderFacturacionRoute('/facturas', {
      'GET /api/facturas': paginaDeFacturas([
        pagadaEnLista,
        { ...vigenteEnLista, saldo: '13634.23' },
      ]),
    })

    const tabla = await screen.findByRole('table', { name: 'Facturas emitidas' })
    const [encabezados, pagada, pendiente] = within(tabla).getAllByRole('row')
    expect(within(encabezados).getByRole('columnheader', { name: 'Saldo' })).toBeInTheDocument()
    expect(pagada).toHaveTextContent('EQ-000124')
    expect(within(pagada).getByRole('cell', { name: 'L 0.00' })).toBeInTheDocument()
    expect(within(pagada).getByRole('cell', { name: 'Pagada' })).toBeInTheDocument()
    expect(within(pendiente).getByRole('cell', { name: 'L 13,634.23' })).toBeInTheDocument()
    expect(within(pendiente).getByRole('cell', { name: 'Vigente' })).toBeInTheDocument()
  })

  it('FAC-15: filtra las pagadas, con el filtro en la URL, y lo conserva al paginar', async () => {
    const { user, router, fetchSpy } = renderFacturacionRoute('/facturas', {
      'GET /api/facturas': paginaDeFacturas([vigenteEnLista, pagadaEnLista]),
      'GET /api/facturas?pago=pagada': paginaDeFacturas([pagadaEnLista], { total: 21 }),
      'GET /api/facturas?pago=pagada&pagina=2': paginaDeFacturas([pagadaEnLista], {
        pagina: 2,
        total: 21,
      }),
    })
    const filtros = await screen.findByRole('search', { name: 'Filtrar facturas' })

    await user.selectOptions(within(filtros).getByLabelText('Pago'), 'Pagadas')
    await user.click(within(filtros).getByRole('button', { name: 'Filtrar' }))

    expect(await screen.findByText('21 facturas')).toHaveAttribute('role', 'status')
    expect(router.state.location.search).toBe('?pago=pagada')
    expect(requestsTo(fetchSpy, '/api/facturas?pago=pagada')).toHaveLength(1)
    expect(within(filtros).getByLabelText('Pago')).toHaveDisplayValue('Pagadas')

    await user.click(screen.getByRole('link', { name: 'Siguiente' }))

    expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?pago=pagada&pagina=2')
  })

  it('FAC-16: sin facturas con saldo pendiente, lo dice sin tabla, y «Todas» quita el filtro', async () => {
    const { user, router } = renderFacturacionRoute('/facturas?pago=pendiente', {
      'GET /api/facturas?pago=pendiente': paginaDeFacturas([]),
      'GET /api/facturas': paginaDeFacturas([vigenteEnLista]),
    })

    expect(
      await screen.findByText('Ninguna factura vigente tiene saldo pendiente.'),
    ).toHaveAttribute('role', 'status')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Pago'), 'Todas')
    await user.click(screen.getByRole('button', { name: 'Filtrar' }))

    expect(await screen.findByText('1 factura')).toBeInTheDocument()
    expect(router.state.location.search).toBe('')
  })
})
