import type { ResumenFactura } from '@equitrak/shared'
import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { requestsTo } from '../../test/api.ts'
import { simularTelefono } from '../../test/pantalla.ts'
import {
  admin,
  anuladaEnLista,
  factura,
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
    expect(within(vigente).getByRole('rowheader')).toHaveTextContent('EQ-000123')
    expect(
      within(vigente)
        .getAllByRole('cell')
        .map((celda) => celda.textContent),
    ).toEqual([
      '7 dic 2026',
      'Constructora Lempira',
      'n.º 12',
      'L 23,634.23',
      'Saldo L 23,634.23',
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
    expect(screen.getByText('Sin facturas todavía')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver alquileres' })).toHaveAttribute(
      'href',
      '/alquileres',
    )
  })

  it('FAC-03: pagina la lista y conserva la página en la URL', async () => {
    const { user, router, fetchSpy } = renderFacturacionRoute('/facturas', {
      'GET /api/facturas': paginaDeFacturas([vigenteEnLista], { total: 21 }),
      'GET /api/facturas?pagina=2': paginaDeFacturas([anuladaEnLista], { pagina: 2, total: 21 }),
    })

    const paginacion = await screen.findByRole('navigation', { name: 'Paginación' })
    expect(within(paginacion).getByText(/^Mostrando/)).toHaveTextContent('Mostrando 1–20 de 21')
    await user.click(within(paginacion).getByRole('link', { name: 'Siguiente' }))

    expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Página 2' })).toHaveAttribute('aria-current', 'page')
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

  it('FAC-26: en el teléfono muestra tarjetas con el número, el estado y el total, con el mismo enlace que la tabla', async () => {
    simularTelefono()
    const { user, router } = renderFacturacionRoute('/facturas', {
      'GET /api/facturas': paginaDeFacturas([vigenteEnLista, anuladaEnLista]),
      'GET /api/facturas/4': { status: 200, body: factura },
    })

    const lista = await screen.findByRole('list', { name: 'Facturas emitidas' })
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    const [vigente, anulada] = within(lista).getAllByRole('listitem')
    expect(vigente).toHaveTextContent('Constructora Lempira · 7 dic 2026')
    expect(within(vigente).getByText('Vigente')).toBeInTheDocument()
    expect(within(vigente).getByText('L 23,634.23')).toBeInTheDocument()
    expect(within(anulada).getByText('Anulada')).toBeInTheDocument()
    await user.click(within(vigente).getByRole('link', { name: 'EQ-000123' }))

    expect(await screen.findByRole('heading', { level: 1, name: /EQ-000123/ })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/facturas/4')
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
  it('FAC-14: muestra el saldo de cada factura en su cobro, y la de saldo 0 como «Pagada»', async () => {
    renderFacturacionRoute('/facturas', {
      'GET /api/facturas': paginaDeFacturas([
        pagadaEnLista,
        { ...vigenteEnLista, saldo: '13634.23' },
      ]),
    })

    const tabla = await screen.findByRole('table', { name: 'Facturas emitidas' })
    const [encabezados, pagada, pendiente] = within(tabla).getAllByRole('row')
    expect(within(encabezados).getByRole('columnheader', { name: 'Cobro' })).toBeInTheDocument()
    expect(pagada).toHaveTextContent('EQ-000124')
    expect(within(pagada).getByText('Pagada completa')).toBeInTheDocument()
    expect(within(pagada).getByRole('cell', { name: 'Pagada' })).toBeInTheDocument()
    expect(within(pendiente).getByText('Saldo L 13,634.23 · 42 % cobrado')).toBeInTheDocument()
    expect(within(pendiente).getByRole('cell', { name: 'Vigente' })).toBeInTheDocument()
  })

  it('FAC-28: la barra de cobro de cada factura vigente marca lo cobrado, el total menos el saldo', async () => {
    renderFacturacionRoute('/facturas', {
      'GET /api/facturas': paginaDeFacturas([
        { ...vigenteEnLista, saldo: '13634.23' },
        pagadaEnLista,
        vigenteEnLista,
        anuladaEnLista,
      ]),
    })

    const tabla = await screen.findByRole('table', { name: 'Facturas emitidas' })
    const [, parcial, pagada, sinPagos, anulada] = within(tabla).getAllByRole('row')
    const barras = [parcial, pagada, sinPagos].map((fila) =>
      within(fila).getByRole('meter', { name: 'Cobrado' }),
    )
    expect(barras.map((barra) => [barra.getAttribute('value'), barra.getAttribute('max')])).toEqual(
      [
        ['10000.00', '23634.23'],
        ['23634.23', '23634.23'],
        ['0.00', '23634.23'],
      ],
    )
    expect(within(sinPagos).getByText('Saldo L 23,634.23')).toBeInTheDocument()
    expect(within(anulada).queryByRole('meter')).not.toBeInTheDocument()
    expect(within(anulada).getByText('No se cobra')).toBeInTheDocument()
    expect(within(anulada).getByText('L 5,175.00').closest('s')).not.toBeNull()
  })

  it('FAC-29: en el teléfono, cada tarjeta dice cuánto falta por cobrar', async () => {
    simularTelefono()
    renderFacturacionRoute('/facturas', {
      'GET /api/facturas': paginaDeFacturas([
        { ...vigenteEnLista, saldo: '13634.23' },
        pagadaEnLista,
        anuladaEnLista,
      ]),
    })

    const lista = await screen.findByRole('list', { name: 'Facturas emitidas' })
    const [parcial, pagada, anulada] = within(lista).getAllByRole('listitem')
    expect(within(parcial).getByText('Saldo L 13,634.23 · 42 % cobrado')).toBeInTheDocument()
    expect(within(pagada).getByText('Pagada completa')).toBeInTheDocument()
    expect(within(anulada).getByText('No se cobra')).toBeInTheDocument()
    expect(within(anulada).getByText('L 5,175.00').closest('s')).not.toBeNull()
  })

  it('FAC-15: filtra las pagadas con su pestaña, con el filtro en la URL, y lo conserva al paginar', async () => {
    const { user, router, fetchSpy } = renderFacturacionRoute('/facturas', {
      'GET /api/facturas': paginaDeFacturas([vigenteEnLista, pagadaEnLista]),
      'GET /api/facturas?pago=pagada': paginaDeFacturas([pagadaEnLista], { total: 21 }),
      'GET /api/facturas?pago=pagada&pagina=2': paginaDeFacturas([pagadaEnLista], {
        pagina: 2,
        total: 21,
      }),
    })
    const pestanas = await screen.findByRole('navigation', { name: 'Filtrar facturas' })
    expect(within(pestanas).getByRole('link', { name: 'Todas' })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await user.click(within(pestanas).getByRole('link', { name: 'Pagadas' }))

    expect(await screen.findByText('21 facturas')).toHaveAttribute('role', 'status')
    expect(router.state.location.search).toBe('?pago=pagada')
    expect(requestsTo(fetchSpy, '/api/facturas?pago=pagada')).toHaveLength(1)
    expect(within(pestanas).getByRole('link', { name: 'Pagadas' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(pestanas).getByRole('link', { name: 'Todas' })).not.toHaveAttribute(
      'aria-current',
    )

    await user.click(screen.getByRole('link', { name: 'Siguiente' }))

    expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?pago=pagada&pagina=2')
  })

  it('FAC-16: sin facturas con saldo pendiente, lo dice sin tabla, y la pestaña «Todas» quita el filtro', async () => {
    const { user, router } = renderFacturacionRoute('/facturas?pago=pendiente', {
      'GET /api/facturas?pago=pendiente': paginaDeFacturas([]),
      'GET /api/facturas': paginaDeFacturas([vigenteEnLista]),
    })

    expect(
      await screen.findByText('Ninguna factura vigente tiene saldo pendiente.'),
    ).toHaveAttribute('role', 'status')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver todas las facturas' })).toHaveAttribute(
      'href',
      '/facturas',
    )

    await user.click(
      within(screen.getByRole('navigation', { name: 'Filtrar facturas' })).getByRole('link', {
        name: 'Todas',
      }),
    )

    expect(await screen.findByText('1 factura')).toBeInTheDocument()
    expect(router.state.location.search).toBe('')
  })

  it('FAC-27: cambiar de pestaña vuelve a la primera página y marca la pestaña elegida', async () => {
    const { user, router, fetchSpy } = renderFacturacionRoute('/facturas?pagina=2', {
      'GET /api/facturas?pagina=2': paginaDeFacturas([vigenteEnLista], { pagina: 2, total: 21 }),
      'GET /api/facturas?pago=pendiente': paginaDeFacturas([vigenteEnLista]),
    })
    const pestanas = await screen.findByRole('navigation', { name: 'Filtrar facturas' })
    expect(within(pestanas).getByRole('link', { name: 'Pendientes' })).toHaveAttribute(
      'href',
      '/facturas?pago=pendiente',
    )

    await user.click(within(pestanas).getByRole('link', { name: 'Pendientes' }))

    expect(await screen.findByText('1 factura')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?pago=pendiente')
    expect(requestsTo(fetchSpy, '/api/facturas?pago=pendiente')).toHaveLength(1)
    expect(within(pestanas).getByRole('link', { name: 'Pendientes' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.queryByRole('search', { name: 'Filtrar facturas' })).not.toBeInTheDocument()
  })
})
