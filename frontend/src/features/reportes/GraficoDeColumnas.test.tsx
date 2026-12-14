import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import GraficoDeColumnas from './GraficoDeColumnas.tsx'

const grupos = [
  {
    id: '2026-10',
    etiqueta: 'oct',
    subetiqueta: '2026',
    valores: [0, 0],
    detalle: 'octubre de 2026: facturado L 0.00, cobrado L 0.00',
  },
  {
    id: '2026-11',
    etiqueta: 'nov',
    valores: [13800, 11500],
    detalle: 'noviembre de 2026: facturado L 13,800.00, cobrado L 11,500.00',
  },
] as const

function renderGrafico() {
  render(
    <GraficoDeColumnas
      titulo="Facturado y cobrado por mes"
      series={['Facturado', 'Cobrado']}
      grupos={grupos}
    />,
  )
  return screen.getByRole('figure', { name: 'Facturado y cobrado por mes' })
}

describe('GraficoDeColumnas', () => {
  it('tiene nombre accesible y no repite los datos a los lectores de pantalla', () => {
    const grafico = renderGrafico()

    expect(grafico).toHaveAccessibleDescription(
      'Gráfico de columnas de Facturado y Cobrado. Las cifras están en la tabla.',
    )
    expect(within(grafico).queryAllByRole('list')).toEqual([])
    expect(within(grafico).queryAllByRole('listitem')).toEqual([])
  })

  it('muestra la leyenda de las dos series, los meses y el eje', () => {
    const grafico = renderGrafico()

    for (const texto of ['Facturado', 'Cobrado', 'oct', '2026', 'nov', 'L 0', 'L 20 k']) {
      expect(within(grafico).getByText(texto)).toBeVisible()
    }
  })

  it('al pasar el puntero por un mes, muestra sus dos cifras', () => {
    const grafico = renderGrafico()

    expect(
      within(grafico).getByTitle('noviembre de 2026: facturado L 13,800.00, cobrado L 11,500.00'),
    ).toBeInTheDocument()
  })
})
