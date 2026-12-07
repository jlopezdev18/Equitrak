import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { alquiler, renderAlquileresRoute } from './testing.tsx'

describe('Detalle del alquiler', () => {
  it('ALQ-10: muestra el cliente, la obra, el estado, las líneas y el total estimado', async () => {
    renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': { status: 200, body: alquiler },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alquiler n.º 12' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Constructora Lempira' })).toHaveAttribute(
      'href',
      '/clientes/7',
    )
    expect(screen.getByText('Residencial Los Pinos')).toBeInTheDocument()
    expect(screen.getByText('Reservado')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByText('Ana López')).toBeInTheDocument()

    const tabla = screen.getByRole('table', { name: 'Líneas del alquiler' })
    const filas = within(tabla).getAllByRole('row')
    expect(filas.map((fila) => fila.textContent)).toEqual([
      'EquipoDesdeHastaDíasTarifa diariaImporteEstado',
      'EXC-001 · Excavadora CAT 32010 dic 202612 dic 20263L 4,500.00L 13,500.00Reservada',
      'COM-001 · Rodo compactador11 dic 202611 dic 20261L 1,800.50L 1,800.50Reservada',
      'Total estimadoL 15,300.50',
    ])
    expect(
      within(tabla).getByRole('link', { name: 'EXC-001 · Excavadora CAT 320' }),
    ).toHaveAttribute('href', '/equipos/5')
  })

  it('ALQ-11: un alquiler que no existe muestra el aviso dentro del layout', async () => {
    renderAlquileresRoute('/alquileres/999', {
      'GET /api/alquileres/999': {
        status: 404,
        body: { error: { codigo: 'NO_ENCONTRADO', mensaje: 'El alquiler no existe.' } },
      },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alquiler no encontrado' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a alquileres' })).toHaveAttribute(
      'href',
      '/alquileres',
    )
  })
})
