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

/** Textos de cada pago de la lista: el método, la fecha y quién lo registró, y el monto. */
function pagosDeLaLista(seccion: HTMLElement) {
  return within(within(seccion).getByRole('list', { name: 'Pagos' }))
    .getAllByRole('listitem')
    .map((pago) =>
      within(pago)
        .getAllByText(/.+/)
        .map((texto) => texto.textContent),
    )
}

/** Pares término-definición del resumen del panel de cobro. */
function resumenDePagos(panel: HTMLElement) {
  return within(panel)
    .getAllByRole('term')
    .map((termino) => [termino.textContent, termino.nextElementSibling?.textContent])
}

/** Panel «Cobro»: lo pagado, el saldo y el formulario para registrar un pago. */
function panelDeCobro() {
  return screen.findByRole('region', { name: 'Cobro' })
}

/** Sección «Pagos»: la lista de los pagos registrados. */
function seccionDePagos() {
  return screen.findByRole('region', { name: 'Pagos' })
}

describe('Pagos de una factura', () => {
  it('FAC-25: cada pago es un elemento de la lista «Pagos», que se ajusta al ancho sin región desplazable', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: conDosPagos },
    })

    const seccion = await seccionDePagos()
    expect(
      within(within(seccion).getByRole('list', { name: 'Pagos' })).getAllByRole('listitem'),
    ).toHaveLength(2)
    expect(screen.queryByRole('region', { name: 'Tabla de pagos' })).not.toBeInTheDocument()
  })

  it('FAC-17: muestra cada pago con su fecha, su método, quién lo registró y su monto, y el saldo', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: conDosPagos },
    })

    expect(resumenDePagos(await panelDeCobro())).toEqual([
      ['Total', 'L 23,634.23'],
      ['Pagado', 'L 10,634.23'],
      ['Saldo pendiente', 'L 13,000.00'],
    ])
    expect(pagosDeLaLista(await seccionDePagos())).toEqual([
      ['Transferencia', '8 dic 2026 · Ana López', 'L 10,000.00'],
      ['Efectivo', '9 dic 2026 · Luis Mejía', 'L 634.23'],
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
    const cobro = await panelDeCobro()
    expect(within(seccion).getByText('Aún no hay pagos.')).toBeInTheDocument()
    const formulario = within(cobro).getByRole('form', { name: 'Registrar un pago' })

    await user.type(within(formulario).getByLabelText('Monto (L)'), '1,000')
    await user.click(within(formulario).getByRole('radio', { name: 'Efectivo' }))
    await user.click(within(formulario).getByRole('button', { name: 'Registrar pago' }))

    expect(
      await within(cobro).findByText(
        'Pago registrado: L 1,000.00 en efectivo. Saldo pendiente: L 22,634.23.',
      ),
    ).toHaveAttribute('role', 'status')
    expect(bodiesSentTo(fetchSpy, pagosUrl)).toEqual([{ monto: '1000.00', metodo: 'efectivo' }])
    await waitFor(() =>
      expect(resumenDePagos(cobro)).toContainEqual(['Saldo pendiente', 'L 22,634.23']),
    )
    expect(within(seccion).getByRole('list', { name: 'Pagos' })).toHaveTextContent('L 1,000.00')
    expect(within(cobro).getByLabelText('Monto (L)')).toHaveValue('')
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

    const cobro = await panelDeCobro()
    expect(resumenDePagos(cobro)).toContainEqual(['Saldo pendiente', 'L 0.00'])
    expect(within(cobro).getByText('La factura está pagada.')).toBeInTheDocument()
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

    const cobro = await panelDeCobro()
    expect(within(cobro).getByText('Una factura anulada no admite pagos.')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Registrar un pago' })).not.toBeInTheDocument()
  })

  it('FAC-32: la barra del panel de cobro marca lo pagado, el total menos el saldo', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: conDosPagos },
    })

    const barra = within(await panelDeCobro()).getByRole('meter', { name: 'Cobrado' })
    expect(barra).toHaveAttribute('value', '10634.23')
    expect(barra).toHaveAttribute('max', '23634.23')
  })

  it('FAC-33: «Usar el saldo completo» llena el monto con el saldo pendiente, que se puede registrar', async () => {
    const { user, fetchSpy } = renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: conDosPagos },
      [`POST ${pagosUrl}`]: {
        status: 201,
        body: { ...conDosPagos, saldo: '0.00', pagada: true },
      },
    })
    const formulario = await screen.findByRole('form', { name: 'Registrar un pago' })
    const monto = within(formulario).getByLabelText('Monto (L)')
    await user.type(monto, '50')

    await user.click(within(formulario).getByRole('button', { name: 'Usar el saldo completo' }))

    expect(monto).toHaveValue('13,000.00')
    await user.click(within(formulario).getByRole('radio', { name: 'Transferencia' }))
    await user.click(within(formulario).getByRole('button', { name: 'Registrar pago' }))

    expect(
      await screen.findByText(
        'Pago registrado: L 13,000.00 por transferencia. La factura quedó pagada.',
      ),
    ).toHaveAttribute('role', 'status')
    expect(bodiesSentTo(fetchSpy, pagosUrl)).toEqual([
      { monto: '13000.00', metodo: 'transferencia' },
    ])
  })

  it('FAC-34: el método de pago es un grupo de radios con su leyenda, uno por método', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: factura },
    })

    const grupo = await screen.findByRole('radiogroup', { name: 'Método de pago' })
    expect(grupo.tagName).toBe('FIELDSET')
    expect(within(grupo).getByText('Método de pago').tagName).toBe('LEGEND')
    expect(
      within(grupo)
        .getAllByRole('radio')
        .map((radio) => radio.closest('label')?.textContent),
    ).toEqual(['Efectivo', 'Transferencia'])
  })
})
