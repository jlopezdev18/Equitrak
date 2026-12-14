import type { ReporteVencidos } from '@equitrak/shared'
import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ok, renderReportes } from './testing.tsx'

const sinVencidos: ReporteVencidos = { hoy: '2026-12-08', datos: [] }

describe('Marco de los reportes', () => {
  it('REP-29: cada pestaña lleva un icono que los lectores de pantalla no leen', async () => {
    renderReportes('/reportes/vencidos', { 'GET /api/reportes/vencidos': ok(sinVencidos) })

    const pestanas = await screen.findByRole('navigation', { name: 'Tipos de reporte' })
    for (const pestana of within(pestanas).getAllByRole('link')) {
      expect(pestana.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
    expect(within(pestanas).getByRole('link', { name: 'Alquileres vencidos' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('REP-30: «Imprimir» abre el diálogo de impresión del navegador', async () => {
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => {})
    const { user } = renderReportes('/reportes/vencidos', {
      'GET /api/reportes/vencidos': ok(sinVencidos),
    })

    await user.click(await screen.findByRole('button', { name: 'Imprimir' }))

    expect(imprimir).toHaveBeenCalledOnce()
  })
})
