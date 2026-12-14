import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { simularTelefono } from '../../test/pantalla.ts'
import { factura, renderFacturacionRoute } from './testing.tsx'

/** Pares término-definición de la ficha de la factura. */
function ficha() {
  const lista = screen.getAllByRole('definition')[0].closest('dl')
  if (!lista) throw new Error('No hay ficha de la factura.')
  return within(lista)
    .getAllByRole('term')
    .map((termino) => [termino.textContent, termino.nextElementSibling?.textContent])
}

/** Texto de cada celda de cada fila, encabezados incluidos. */
function filas(tabla: HTMLElement) {
  return within(tabla)
    .getAllByRole('row')
    .map((fila) => Array.from(fila.querySelectorAll('th, td'), (celda) => celda.textContent))
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Detalle de una factura', () => {
  it('FAC-24: la tabla del detalle es una región que se desplaza con el teclado en pantallas estrechas', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: factura },
    })

    expect(await screen.findByRole('region', { name: 'Detalle de la factura' })).toHaveAttribute(
      'tabindex',
      '0',
    )
  })

  it('APP-14: las migas de pan llevan a la lista de facturas y marcan la página actual', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: factura },
    })

    const migas = await screen.findByRole('navigation', { name: 'Migas de pan' })
    expect(within(migas).getByRole('link', { name: 'Facturas' })).toHaveAttribute(
      'href',
      '/facturas',
    )
    expect(within(migas).getByText('Factura EQ-000123')).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('link', { name: /^Volver a/ })).not.toBeInTheDocument()
  })

  it('FAC-05: muestra el cliente, cada línea con sus días, su tarifa y su cargo, y el subtotal, el ISV y el total', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: factura },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Factura EQ-000123' }),
    ).toBeInTheDocument()
    expect(ficha()).toEqual([
      ['Cliente', 'Constructora Lempira'],
      ['Documento', '08011999123456'],
      ['Dirección', 'Col. Palmira, Tegucigalpa'],
      ['Fecha de emisión', '7 dic 2026'],
      ['Alquiler', 'n.º 12'],
      ['Emitida por', 'Ana López'],
      ['Estado', 'Vigente'],
    ])
    expect(screen.getByRole('link', { name: 'n.º 12' })).toHaveAttribute('href', '/alquileres/12')
    expect(filas(screen.getByRole('table', { name: 'Detalle de la factura' }))).toEqual([
      ['Equipo', 'Días', 'Tarifa diaria', 'Cargo por retraso', 'Importe'],
      ['EXC-001 Excavadora CAT 320', '10', 'L 1,500.00', 'L 3,000.00', 'L 18,000.00'],
      ['COM-001 Rodo compactador', '3', 'L 850.50', 'L 0.00', 'L 2,551.50'],
      ['Subtotal', 'L 20,551.50'],
      ['ISV (15 %)', 'L 3,082.73'],
      ['Total', 'L 23,634.23'],
    ])
    expect(screen.getByText(/Comprobante interno: no es una factura fiscal/)).toBeInTheDocument()
  })

  it('FAC-06: «Imprimir» abre el diálogo de impresión del navegador', async () => {
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => {})
    const { user } = renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: factura },
    })

    await user.click(await screen.findByRole('button', { name: 'Imprimir' }))

    expect(imprimir).toHaveBeenCalledTimes(1)
  })

  it('FAC-07: una factura anulada muestra el motivo', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': {
        status: 200,
        body: {
          ...factura,
          anulada: true,
          motivoAnulacion: 'Error en el cliente',
          anulacion: {
            fecha: '2026-12-08T16:30:00.000Z',
            motivo: 'Error en el cliente',
            anuladaPor: 'Luis Mejía',
          },
        },
      },
    })

    await screen.findByRole('heading', { level: 1, name: 'Factura EQ-000123' })
    expect(ficha()).toContainEqual(['Estado', 'Anulada'])
    expect(screen.getByRole('region', { name: 'Factura anulada' })).toHaveTextContent(
      'Error en el cliente',
    )
  })

  it('FAC-30: el comprobante es un documento con la marca, el número, la ficha, las líneas y los importes, sin los controles', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: factura },
    })

    const documento = await screen.findByRole('article', { name: 'Factura EQ-000123' })
    expect(within(documento).getByText('Equitrak')).toBeInTheDocument()
    expect(within(documento).getByText('Alquiler de maquinaria')).toBeInTheDocument()
    expect(within(documento).getByText('EQ-000123')).toBeInTheDocument()
    expect(within(documento).getByText('Constructora Lempira')).toBeInTheDocument()
    expect(
      within(documento).getByRole('table', { name: 'Detalle de la factura' }),
    ).toHaveTextContent('L 23,634.23')
    expect(within(documento).getByText(/Comprobante interno/)).toBeInTheDocument()
    expect(within(documento).queryByRole('button')).not.toBeInTheDocument()
    expect(within(documento).queryByRole('form')).not.toBeInTheDocument()
    expect(within(documento).queryByRole('region', { name: 'Cobro' })).not.toBeInTheDocument()
  })

  it('FAC-31: el aviso de una factura anulada va dentro del documento, para que se imprima con él', async () => {
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': {
        status: 200,
        body: {
          ...factura,
          anulada: true,
          motivoAnulacion: 'Error en el cliente',
          anulacion: {
            fecha: '2026-12-08T16:30:00.000Z',
            motivo: 'Error en el cliente',
            anuladaPor: 'Luis Mejía',
          },
        },
      },
    })

    const documento = await screen.findByRole('article', { name: 'Factura EQ-000123' })
    expect(within(documento).getByRole('region', { name: 'Factura anulada' })).toHaveTextContent(
      'Error en el cliente',
    )
  })

  it('FAC-35: en el teléfono, cada línea es un elemento de la lista con sus días, su tarifa y su cargo, y los importes van debajo', async () => {
    simularTelefono()
    renderFacturacionRoute('/facturas/4', {
      'GET /api/facturas/4': { status: 200, body: factura },
    })

    const documento = await screen.findByRole('article', { name: 'Factura EQ-000123' })
    expect(within(documento).queryByRole('table')).not.toBeInTheDocument()
    const lineas = within(documento).getByRole('list', { name: 'Detalle de la factura' })
    expect(
      within(lineas)
        .getAllByRole('listitem')
        .map((linea) =>
          within(linea)
            .getAllByText(/.+/)
            .map((texto) => texto.textContent),
        ),
    ).toEqual([
      [
        'EXC-001 Excavadora CAT 320',
        '10 días × L 1,500.00 + L 3,000.00 por retraso',
        'L 18,000.00',
      ],
      ['COM-001 Rodo compactador', '3 días × L 850.50', 'L 2,551.50'],
    ])
    const importes = within(documento)
      .getAllByRole('term')
      .find((termino) => termino.textContent === 'Total')
      ?.closest('dl')
    if (!importes) throw new Error('No están los importes de la factura.')
    expect(
      within(importes)
        .getAllByRole('term')
        .map((termino) => [termino.textContent, termino.nextElementSibling?.textContent]),
    ).toEqual([
      ['Subtotal', 'L 20,551.50'],
      ['ISV (15 %)', 'L 3,082.73'],
      ['Total', 'L 23,634.23'],
    ])
  })

  it('FAC-08: una factura que no existe muestra un aviso con el camino de vuelta', async () => {
    renderFacturacionRoute('/facturas/999', {
      'GET /api/facturas/999': {
        status: 404,
        body: { error: { codigo: 'NO_ENCONTRADO', mensaje: 'La factura no existe.' } },
      },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Factura no encontrada' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a facturas' })).toHaveAttribute(
      'href',
      '/facturas',
    )
  })
})
