import type { DetalleFactura } from '@equitrak/shared'
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { esperarAviso } from '../../test/avisos.ts'
import { admin, bodiesSentTo, factura, renderFacturacionRoute } from './testing.tsx'

const anulada: DetalleFactura = {
  ...factura,
  anulada: true,
  motivoAnulacion: 'Cliente equivocado',
  anulacion: {
    fecha: '2026-12-08T16:30:00.000Z',
    motivo: 'Cliente equivocado',
    anuladaPor: 'Luis Mejía',
  },
}

/** Pares término-definición de una lista de la página. */
function pares(lista: HTMLElement) {
  return within(lista)
    .getAllByRole('term')
    .map((termino) => [termino.textContent, termino.nextElementSibling?.textContent])
}

/** Texto del estado en la ficha de la factura. */
function estadoEnLaFicha() {
  const ficha = screen.getAllByRole('definition')[0].closest('dl')
  if (!ficha) throw new Error('No hay ficha de la factura.')
  return pares(ficha).find(([termino]) => termino === 'Estado')?.[1]
}

describe('Anular una factura', () => {
  it('ANU-01: un empleado no ve «Anular factura»', async () => {
    renderFacturacionRoute('/facturas/4', { 'GET /api/facturas/4': { status: 200, body: factura } })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Factura EQ-000123' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Anular factura' })).not.toBeInTheDocument()
  })

  it('ANU-02: el admin pide anularla y ve la confirmación con el motivo, sin llamar a la API', async () => {
    const { user, fetchSpy } = renderFacturacionRoute(
      '/facturas/4',
      { 'GET /api/facturas/4': { status: 200, body: factura } },
      admin,
    )

    await user.click(await screen.findByRole('button', { name: 'Anular factura' }))

    const confirmacion = screen.getByRole('form', { name: 'Confirmar la anulación' })
    expect(confirmacion).toHaveTextContent(
      'La factura EQ-000123 quedará anulada: conserva su número y sus datos, pero deja de contar en los ingresos. No se puede deshacer.',
    )
    expect(within(confirmacion).getByLabelText('Motivo de la anulación')).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Anular factura' })).not.toBeInTheDocument()
    expect(bodiesSentTo(fetchSpy, '/api/facturas/4/anulacion')).toEqual([])
  })

  it('ANU-03: exige el motivo sin llamar a la API', async () => {
    const { user, fetchSpy } = renderFacturacionRoute(
      '/facturas/4',
      { 'GET /api/facturas/4': { status: 200, body: factura } },
      admin,
    )

    await user.click(await screen.findByRole('button', { name: 'Anular factura' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar anulación' }))

    const motivo = screen.getByLabelText('Motivo de la anulación')
    expect(motivo).toHaveAccessibleDescription('Por favor, indique el motivo de la anulación.')
    expect(motivo).toHaveAttribute('aria-invalid', 'true')
    expect(motivo).toHaveFocus()
    expect(bodiesSentTo(fetchSpy, '/api/facturas/4/anulacion')).toEqual([])
  })

  it('ANU-04: «Cancelar» cierra la confirmación sin llamar a la API y devuelve el foco', async () => {
    const { user, fetchSpy } = renderFacturacionRoute(
      '/facturas/4',
      { 'GET /api/facturas/4': { status: 200, body: factura } },
      admin,
    )

    await user.click(await screen.findByRole('button', { name: 'Anular factura' }))
    await user.type(screen.getByLabelText('Motivo de la anulación'), 'Cliente equivocado')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('form', { name: 'Confirmar la anulación' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Anular factura' })).toHaveFocus()
    expect(bodiesSentTo(fetchSpy, '/api/facturas/4/anulacion')).toEqual([])
  })

  it('ANU-05: el admin la anula con su motivo y la factura queda marcada como anulada', async () => {
    const { user, fetchSpy } = renderFacturacionRoute(
      '/facturas/4',
      {
        'GET /api/facturas/4': [
          { status: 200, body: factura },
          { status: 200, body: anulada },
        ],
        'POST /api/facturas/4/anulacion': { status: 200, body: anulada },
      },
      admin,
    )

    await user.click(await screen.findByRole('button', { name: 'Anular factura' }))
    await user.type(screen.getByLabelText('Motivo de la anulación'), '  Cliente equivocado ')
    await user.click(screen.getByRole('button', { name: 'Confirmar anulación' }))

    await esperarAviso('Factura EQ-000123 anulada.')
    expect(bodiesSentTo(fetchSpy, '/api/facturas/4/anulacion')).toEqual([
      { motivo: 'Cliente equivocado' },
    ])
    await waitFor(() => expect(estadoEnLaFicha()).toBe('Anulada'))
    expect(screen.getByRole('heading', { level: 2, name: 'Factura anulada' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Anular factura' })).not.toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Confirmar la anulación' })).not.toBeInTheDocument()
  })

  it('ANU-06: muestra el error de la API y conserva el motivo', async () => {
    const { user } = renderFacturacionRoute(
      '/facturas/4',
      {
        'GET /api/facturas/4': { status: 200, body: factura },
        'POST /api/facturas/4/anulacion': {
          status: 409,
          body: { error: { codigo: 'FACTURA_ANULADA', mensaje: 'La factura ya está anulada.' } },
        },
      },
      admin,
    )

    await user.click(await screen.findByRole('button', { name: 'Anular factura' }))
    await user.type(screen.getByLabelText('Motivo de la anulación'), 'Cliente equivocado')
    await user.click(screen.getByRole('button', { name: 'Confirmar anulación' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('La factura ya está anulada.')
    expect(screen.getByLabelText('Motivo de la anulación')).toHaveValue('Cliente equivocado')
  })

  it('ANU-07: una factura anulada muestra el motivo, la fecha y el admin que la anuló, sin «Anular factura»', async () => {
    renderFacturacionRoute(
      '/facturas/4',
      { 'GET /api/facturas/4': { status: 200, body: anulada } },
      admin,
    )

    const aviso = await screen.findByRole('region', { name: 'Factura anulada' })
    expect(estadoEnLaFicha()).toBe('Anulada')
    expect(pares(aviso)).toEqual([
      ['Motivo', 'Cliente equivocado'],
      ['Anulada el', '8 dic 2026'],
      ['Anulada por', 'Luis Mejía'],
    ])
    expect(within(aviso).getByText(/conserva su número y sus datos/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Anular factura' })).not.toBeInTheDocument()
  })
})
