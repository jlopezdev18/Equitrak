import type { ReporteIngresos } from '@equitrak/shared'
import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ok, renderReportes } from './testing.tsx'

/** Ingresos de un rango sin facturas: los atajos no dependen de lo que responda la API. */
function sinFacturas(desde: string, hasta: string): ReporteIngresos {
  const totales = { facturas: 0, facturado: '0.00', isv: '0.00', cobrado: '0.00', saldo: '0.00' }
  return { desde, hasta, meses: [], totales }
}

/** Respuesta simulada de los ingresos de ese rango. */
function ingresosDe(desde: string, hasta: string) {
  return {
    [`GET /api/reportes/ingresos?desde=${desde}&hasta=${hasta}`]: ok(sinFacturas(desde, hasta)),
  }
}

describe('Atajos de rango de los reportes por meses', () => {
  // 10 de febrero de 2027 en Tegucigalpa: los atajos cruzan el cambio de año.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-02-10T18:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('REP-25: cada atajo pone su rango en la URL y queda marcado', async () => {
    const { user, router } = renderReportes('/reportes/ingresos', {
      ...ingresosDe('2026-09', '2027-02'),
      ...ingresosDe('2026-12', '2027-02'),
      ...ingresosDe('2027-01', '2027-02'),
    })

    const atajos = await screen.findByRole('group', { name: 'Atajos de rango' })
    expect(
      within(atajos)
        .getAllByRole('button')
        .map(({ textContent }) => textContent),
    ).toEqual(['3 meses', '6 meses', 'Este año'])
    // Sin consulta, el reporte muestra los últimos 6 meses.
    expect(within(atajos).getByRole('button', { name: '6 meses' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await user.click(within(atajos).getByRole('button', { name: '3 meses' }))
    expect(router.state.location.search).toBe('?desde=2026-12&hasta=2027-02')
    // El campo ya existe: hay que esperar a que el formulario tome la nueva consulta.
    await waitFor(() => expect(screen.getByLabelText('Desde')).toHaveValue('2026-12'))
    expect(within(atajos).getByRole('button', { name: '3 meses' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(atajos).getByRole('button', { name: '6 meses' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    await user.click(within(atajos).getByRole('button', { name: 'Este año' }))
    expect(router.state.location.search).toBe('?desde=2027-01&hasta=2027-02')

    await user.click(within(atajos).getByRole('button', { name: '6 meses' }))
    expect(router.state.location.search).toBe('?desde=2026-09&hasta=2027-02')
  })

  it('REP-25: un rango a medida no marca ningún atajo', async () => {
    renderReportes('/reportes/ingresos?desde=2026-05&hasta=2026-08', {
      ...ingresosDe('2026-05', '2026-08'),
    })

    const atajos = await screen.findByRole('group', { name: 'Atajos de rango' })
    for (const atajo of within(atajos).getAllByRole('button')) {
      expect(atajo).toHaveAttribute('aria-pressed', 'false')
    }
  })
})
