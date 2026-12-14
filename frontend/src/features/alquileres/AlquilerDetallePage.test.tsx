import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { alquiler, renderAlquileresRoute } from './testing.tsx'

/** El valor de un dato de la cabecera de resumen: el `dd` que sigue a su `dt`. */
function detailTerm(term: string) {
  return screen.getByText(term, { selector: 'dt' }).nextElementSibling?.textContent
}

describe('Detalle del alquiler', () => {
  it('ALQ-10: resume el alquiler en su cabecera y muestra sus líneas y el total estimado', async () => {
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
    expect(detailTerm('Obra')).toBe('Residencial Los Pinos')
    expect(detailTerm('Estado')).toBe('Reservado')
    expect(detailTerm('Período')).toBe('Del 10 dic 2026 al 12 dic 2026')
    expect(
      within(screen.getByRole('main')).getByText(
        'Registrado el 07 de diciembre de 2026 por Ana López',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText('Factura', { selector: 'dt' })).not.toBeInTheDocument()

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

  it('APP-14: las migas de pan llevan a la lista de alquileres y marcan la página actual', async () => {
    renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': { status: 200, body: alquiler },
    })

    const migas = await screen.findByRole('navigation', { name: 'Migas de pan' })
    expect(within(migas).getByRole('link', { name: 'Alquileres' })).toHaveAttribute(
      'href',
      '/alquileres',
    )
    expect(within(migas).getByText('Alquiler n.º 12')).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('link', { name: /^Volver a/ })).not.toBeInTheDocument()
  })

  it('LIS-07: marca el alquiler vencido y muestra los días de atraso de su línea vencida', async () => {
    const [excavadora, compactadora] = alquiler.lineas
    renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': {
        status: 200,
        body: {
          ...alquiler,
          estado: 'entregado',
          vencido: true,
          lineas: [
            { ...excavadora, estado: 'entregada', diasDeAtraso: 3 },
            { ...compactadora, estado: 'entregada', diasDeAtraso: 0 },
          ],
        },
      },
    })

    const estado = await screen.findByText('Estado', { selector: 'dt' })
    expect(estado.nextElementSibling).toHaveTextContent('EntregadoVencido')
    const tabla = screen.getByRole('table', { name: 'Líneas del alquiler' })
    const [, primera, segunda] = within(tabla).getAllByRole('row')
    expect(within(primera).getAllByRole('cell').at(-1)).toHaveTextContent(
      'EntregadaVencida · 3 días de atraso',
    )
    expect(within(segunda).getAllByRole('cell').at(-1)).toHaveTextContent(/^Entregada$/)
    expect(within(tabla).getByRole('row', { name: /Total estimado/ })).toHaveTextContent(
      'L 15,300.50',
    )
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
