import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  admin,
  bodiesSentTo,
  renderFacturacionRoute,
  tasaFijada,
  tasaPorDefecto,
} from './testing.tsx'

const tasaUrl = '/api/tasas-isv'

describe('Tasa de ISV', () => {
  it('FAC-09: el admin ve la tasa vigente y fija otra con la que se emitirán las facturas nuevas', async () => {
    const { user, fetchSpy } = renderFacturacionRoute(
      '/facturas/tasa-isv',
      {
        'GET /api/tasas-isv/vigente': [
          { status: 200, body: tasaPorDefecto },
          { status: 200, body: tasaFijada },
        ],
        [`POST ${tasaUrl}`]: { status: 201, body: tasaFijada },
      },
      admin,
    )

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tasa de ISV' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Tasa vigente: 15 %, la tasa por defecto.')).toBeInTheDocument()
    const formulario = screen.getByRole('form', { name: 'Nueva tasa de ISV' })
    const porcentaje = within(formulario).getByLabelText('Nueva tasa (%)')
    expect(porcentaje).toHaveValue('15')

    await user.clear(porcentaje)
    await user.type(porcentaje, '18')
    await user.click(within(formulario).getByRole('button', { name: 'Guardar tasa' }))

    expect(
      await screen.findByText(
        'Tasa de ISV actualizada: las facturas nuevas se emitirán con el 18 %. Las ya emitidas no cambian.',
      ),
    ).toHaveAttribute('role', 'status')
    expect(bodiesSentTo(fetchSpy, tasaUrl)).toEqual([{ porcentaje: '18' }])
    expect(
      await screen.findByText('Tasa vigente: 18 %, fijada por Luis Mejía el 7 dic 2026.'),
    ).toBeInTheDocument()
  })

  it('FAC-10: valida el porcentaje junto al campo antes de enviarlo', async () => {
    const { user, fetchSpy } = renderFacturacionRoute(
      '/facturas/tasa-isv',
      { 'GET /api/tasas-isv/vigente': { status: 200, body: tasaPorDefecto } },
      admin,
    )
    const porcentaje = await screen.findByLabelText('Nueva tasa (%)')

    await user.clear(porcentaje)
    await user.type(porcentaje, '120')
    await user.click(screen.getByRole('button', { name: 'Guardar tasa' }))

    expect(porcentaje).toHaveAccessibleDescription(
      'Ingrese un porcentaje de 0 a 100, con hasta 2 decimales (ej. 15).',
    )
    expect(porcentaje).toHaveAttribute('aria-invalid', 'true')
    expect(bodiesSentTo(fetchSpy, tasaUrl)).toEqual([])
  })

  it('FAC-11: muestra el rechazo de la API junto al campo', async () => {
    const { user } = renderFacturacionRoute(
      '/facturas/tasa-isv',
      {
        'GET /api/tasas-isv/vigente': { status: 200, body: tasaPorDefecto },
        [`POST ${tasaUrl}`]: {
          status: 400,
          body: {
            error: {
              codigo: 'VALIDACION',
              mensaje: 'Revise los campos marcados.',
              campos: { porcentaje: 'Ingrese un porcentaje de 0 a 100.' },
            },
          },
        },
      },
      admin,
    )

    await user.click(await screen.findByRole('button', { name: 'Guardar tasa' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Revise los campos marcados.')
    await waitFor(() =>
      expect(screen.getByLabelText('Nueva tasa (%)')).toHaveAccessibleDescription(
        'Ingrese un porcentaje de 0 a 100.',
      ),
    )
  })

  it('FAC-12: un empleado que abre la URL ve que la sección es solo para administradores', async () => {
    renderFacturacionRoute('/facturas/tasa-isv', {
      'GET /api/tasas-isv/vigente': { status: 200, body: tasaPorDefecto },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Acceso denegado' }),
    ).toBeInTheDocument()
  })
})
