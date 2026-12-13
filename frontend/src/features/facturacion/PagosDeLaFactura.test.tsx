import type { DetalleFactura } from '@equitrak/shared'
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { bodiesSentTo, factura, renderFacturacionRoute } from './testing.tsx'

const pagosUrl = '/api/facturas/4/pagos'

/** La factura de L 23,634.23 con dos pagos: le quedan L 13,000.00. */
const conDosPagos: DetalleFactura = {
  ...factura,
  saldo: '13000.00',
  pagos: [
    {
      id: 1,
      fecha: '2026-12-08',
      monto: '10000.00',
      metodo: 'transferencia',
      registradoPor: 'Ana López',
    },
    {
      id: 2,
      fecha: '2026-12-09',
      monto: '634.23',
      metodo: 'efectivo',
      registradoPor: 'Luis Mejía',
    },
  ],
}

/** La factura después de registrar un pago de L 1,000.00 en efectivo. */
const conUnPago: DetalleFactura = {
  ...factura,
  saldo: '22634.23',
  pagos: [
    {
      id: 3,
      fecha: '2026-12-08',
      monto: '1000.00',
      metodo: 'efectivo',
      registradoPor: 'Ana López',
    },
  ],
}

/** Texto de cada celda de cada fila, encabezados incluidos. */
function filas(tabla: HTMLElement) {
  return within(tabla)
    .getAllByRole('row')
    .map((fila) => Array.from(fila.querySelectorAll('th, td'), (celda) => celda.textContent))
}

/** Pares término-definición del resumen de pagos de la sección. */
function resumenDePagos(seccion: HTMLElement) {
  return within(seccion)
    .getAllByRole('term')
    .map((termino) => [termino.textContent, termino.nextElementSibling?.textContent])
}

function seccionDePagos() {
  return screen.findByRole('region', { name: 'Pagos' })
}

describe('Pagos de una factura', () => {
  it('FAC-25: la tabla de pagos es una región que se desplaza con el teclado en pantallas estrechas', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: conDosPagos },
    })

    expect(await screen.findByRole('region', { name: 'Tabla de pagos' })).toHaveAttribute(
      'tabindex',
      '0',
    )
  })

  it('FAC-17: muestra cada pago con su fecha, su método, quién lo registró y su monto, y el saldo', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: conDosPagos },
    })

    const seccion = await seccionDePagos()
    expect(resumenDePagos(seccion)).toEqual([
      ['Total', 'L 23,634.23'],
      ['Pagado', 'L 10,634.23'],
      ['Saldo pendiente', 'L 13,000.00'],
    ])
    expect(filas(within(seccion).getByRole('table', { name: 'Pagos' }))).toEqual([
      ['Fecha', 'Método', 'Registrado por', 'Monto'],
      ['8 dic 2026', 'Transferencia', 'Ana López', 'L 10,000.00'],
      ['9 dic 2026', 'Efectivo', 'Luis Mejía', 'L 634.23'],
    ])
  })

  it('FAC-18: registra un pago, anuncia el saldo que queda y vuelve a cargar la factura', async () => {
    const { user, fetchSpy } = renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': [
        { status: 200, body: factura },
        { status: 200, body: conUnPago },
      ],
      [`POST ${pagosUrl}`]: { status: 201, body: conUnPago },
    })
    const seccion = await seccionDePagos()
    expect(within(seccion).getByText('Aún no hay pagos.')).toBeInTheDocument()
    const formulario = within(seccion).getByRole('form', { name: 'Registrar un pago' })

    await user.type(within(formulario).getByLabelText('Monto (L)'), '1,000')
    await user.click(within(formulario).getByRole('radio', { name: 'Efectivo' }))
    await user.click(within(formulario).getByRole('button', { name: 'Registrar pago' }))

    expect(
      await within(seccion).findByText(
        'Pago registrado: L 1,000.00 en efectivo. Saldo pendiente: L 22,634.23.',
      ),
    ).toHaveAttribute('role', 'status')
    expect(bodiesSentTo(fetchSpy, pagosUrl)).toEqual([{ monto: '1000.00', metodo: 'efectivo' }])
    await waitFor(() =>
      expect(resumenDePagos(seccion)).toContainEqual(['Saldo pendiente', 'L 22,634.23']),
    )
    expect(within(seccion).getByRole('table', { name: 'Pagos' })).toHaveTextContent('L 1,000.00')
    expect(within(seccion).getByLabelText('Monto (L)')).toHaveValue('')
  })

  it('FAC-19: valida el monto y el método junto a sus campos antes de enviarlos', async () => {
    const { user, fetchSpy } = renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: factura },
    })
    const formulario = await screen.findByRole('form', { name: 'Registrar un pago' })
    const monto = within(formulario).getByLabelText('Monto (L)')

    await user.click(within(formulario).getByRole('button', { name: 'Registrar pago' }))

    expect(monto).toHaveAccessibleDescription('Por favor, ingrese el monto del pago.')
    expect(monto).toHaveAttribute('aria-invalid', 'true')
    expect(
      within(formulario).getByRole('radiogroup', { name: 'Método de pago' }),
    ).toHaveAccessibleDescription('Por favor, elija el método de pago.')

    await user.type(monto, '0')
    await user.click(within(formulario).getByRole('button', { name: 'Registrar pago' }))

    expect(monto).toHaveAccessibleDescription(
      'Ingrese el monto en lempiras, mayor que 0 y con hasta 2 decimales (ej. 1500.00).',
    )
    expect(bodiesSentTo(fetchSpy, pagosUrl)).toEqual([])
  })

  it('FAC-20: muestra junto al monto el rechazo de la API a un pago mayor que el saldo', async () => {
    const { user } = renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: factura },
      [`POST ${pagosUrl}`]: {
        status: 400,
        body: {
          error: {
            codigo: 'VALIDACION',
            mensaje: 'Revise los campos marcados.',
            campos: { monto: 'El monto no puede ser mayor que el saldo pendiente: L 23,634.23.' },
          },
        },
      },
    })
    const formulario = await screen.findByRole('form', { name: 'Registrar un pago' })

    await user.type(within(formulario).getByLabelText('Monto (L)'), '30000')
    await user.click(within(formulario).getByRole('radio', { name: 'Transferencia' }))
    await user.click(within(formulario).getByRole('button', { name: 'Registrar pago' }))

    expect(await within(formulario).findByRole('alert')).toHaveTextContent(
      'Revise los campos marcados.',
    )
    await waitFor(() =>
      expect(within(formulario).getByLabelText('Monto (L)')).toHaveAccessibleDescription(
        'El monto no puede ser mayor que el saldo pendiente: L 23,634.23.',
      ),
    )
  })

  it('FAC-21: una factura con saldo 0 aparece como «Pagada» y no ofrece el formulario', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': {
        status: 200,
        body: { ...conDosPagos, saldo: '0.00', pagada: true },
      },
    })

    const seccion = await seccionDePagos()
    expect(resumenDePagos(seccion)).toContainEqual(['Saldo pendiente', 'L 0.00'])
    expect(within(seccion).getByText('La factura está pagada.')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Registrar un pago' })).not.toBeInTheDocument()
    const estado = screen.getAllByRole('term').find((termino) => termino.textContent === 'Estado')
    expect(estado?.nextElementSibling).toHaveTextContent('Pagada')
  })

  it('FAC-22: una factura anulada no ofrece el formulario de pago', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': {
        status: 200,
        body: { ...factura, anulada: true, motivoAnulacion: 'Error en el cliente' },
      },
    })

    const seccion = await seccionDePagos()
    expect(within(seccion).getByText('Una factura anulada no admite pagos.')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Registrar un pago' })).not.toBeInTheDocument()
  })
})
