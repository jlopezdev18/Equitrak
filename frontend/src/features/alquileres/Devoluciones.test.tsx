import type { Alquiler, LineaDeAlquiler } from '@equitrak/shared'
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { esperarAviso } from '../../test/avisos.ts'
import { alquiler, bodiesSentTo, dia, renderAlquileresRoute } from './testing.tsx'

const [excavadora, compactadora] = alquiler.lineas

/**
 * Alquiler 12 entregado: la excavadora (L 4,500.00 diarios) terminó hace 3 días
 * y sigue en la obra; la compactadora termina en 2 días.
 */
const entregado: Alquiler = {
  ...alquiler,
  estado: 'entregado',
  vencido: true,
  lineas: [
    {
      ...excavadora,
      fechaInicio: dia(-6),
      fechaFin: dia(-3),
      estado: 'entregada',
      diasDeAtraso: 3,
    },
    { ...compactadora, fechaInicio: dia(-1), fechaFin: dia(2), estado: 'entregada' },
  ],
}

function conLineas(...lineas: LineaDeAlquiler[]): Alquiler {
  return { ...entregado, lineas }
}

/** La excavadora ya devuelta con daños y su cargo; la compactadora sigue en la obra. */
const excavadoraDevuelta = conLineas(
  { ...entregado.lineas[0], estado: 'devuelta', diasDeAtraso: 0, cargoPorRetraso: '13500.00' },
  entregado.lineas[1],
)

const devolucionUrl = '/api/alquileres/12/lineas/30/devolucion'

const nombreExcavadora = 'EXC-001 · Excavadora CAT 320'

function seccionDeDevoluciones() {
  return screen.findByRole('region', { name: 'Devoluciones' })
}

/** Abre el detalle y pulsa «Registrar devolución» en la línea de la excavadora. */
async function abrirFormulario(responses: Parameters<typeof renderAlquileresRoute>[1]) {
  const render = renderAlquileresRoute('/alquileres/12', responses)
  const seccion = await seccionDeDevoluciones()
  await render.user.click(
    within(seccion).getByRole('button', { name: `Registrar devolución de ${nombreExcavadora}` }),
  )
  const formulario = within(seccion).getByRole('form', {
    name: `Devolución de ${nombreExcavadora}`,
  })
  return { ...render, seccion, formulario }
}

describe('Registrar la devolución de una línea', () => {
  it('DEV-01: ofrece «Registrar devolución» en cada línea entregada', async () => {
    renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': {
        status: 200,
        body: conLineas(entregado.lineas[0], { ...compactadora, estado: 'reservada' }),
      },
    })

    const seccion = await seccionDeDevoluciones()
    const lineas = within(seccion).getAllByRole('listitem')
    expect(lineas).toHaveLength(1)
    expect(lineas[0]).toHaveTextContent(nombreExcavadora)
    expect(
      within(lineas[0]).getByRole('button', {
        name: `Registrar devolución de ${nombreExcavadora}`,
      }),
    ).toBeInTheDocument()
  })

  it('DEV-02: un alquiler que aún no tiene equipos en la obra no muestra la sección', async () => {
    renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': { status: 200, body: alquiler },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alquiler n.º 12' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Devoluciones' })).not.toBeInTheDocument()
  })

  it('DEV-03: muestra los días de atraso y el cargo antes de confirmar', async () => {
    const { formulario } = await abrirFormulario({
      'GET /api/alquileres/12': { status: 200, body: entregado },
    })

    expect(formulario).toHaveTextContent('Días de atraso3 días')
    expect(formulario).toHaveTextContent('Cargo por retrasoL 13,500.00')
    expect(within(formulario).getByRole('radio', { name: 'En buen estado' })).toHaveFocus()
  })

  it('DEV-04: una línea devuelta a tiempo muestra que no tiene cargo', async () => {
    const renderizado = renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': { status: 200, body: entregado },
    })
    const seccion = await seccionDeDevoluciones()
    await renderizado.user.click(
      within(seccion).getByRole('button', {
        name: 'Registrar devolución de COM-001 · Rodo compactador',
      }),
    )

    const formulario = within(seccion).getByRole('form', {
      name: 'Devolución de COM-001 · Rodo compactador',
    })
    expect(formulario).toHaveTextContent('Días de atrasoSin atraso')
    expect(formulario).toHaveTextContent('Cargo por retrasoL 0.00')
  })

  it('DEV-05: pide la condición del equipo antes de enviar', async () => {
    const { user, fetchSpy, formulario } = await abrirFormulario({
      'GET /api/alquileres/12': { status: 200, body: entregado },
    })

    await user.click(within(formulario).getByRole('button', { name: 'Confirmar devolución' }))

    const condicion = within(formulario).getByRole('radiogroup', {
      name: 'Condición del equipo',
    })
    expect(condicion).toHaveAccessibleDescription('Por favor, indique la condición del equipo.')
    expect(condicion).toHaveAttribute('aria-invalid', 'true')
    expect(bodiesSentTo(fetchSpy, devolucionUrl)).toEqual([])
  })

  it('DEV-06: avisa dónde quedará el equipo según su condición', async () => {
    const { user, formulario } = await abrirFormulario({
      'GET /api/alquileres/12': { status: 200, body: entregado },
    })

    await user.click(within(formulario).getByRole('radio', { name: 'En buen estado' }))
    expect(formulario).toHaveTextContent('El equipo quedará disponible en la bodega.')

    await user.click(within(formulario).getByRole('radio', { name: 'Con daños' }))
    expect(formulario).toHaveTextContent('El equipo quedará en mantenimiento en la bodega.')
  })

  it('DEV-07: registra la devolución con daños y la nota, y muestra el cargo en la línea', async () => {
    const { user, fetchSpy, seccion, formulario } = await abrirFormulario({
      'GET /api/alquileres/12': [
        { status: 200, body: entregado },
        { status: 200, body: excavadoraDevuelta },
      ],
      [`POST ${devolucionUrl}`]: { status: 200, body: excavadoraDevuelta },
    })

    await user.click(within(formulario).getByRole('radio', { name: 'Con daños' }))
    await user.type(within(formulario).getByLabelText('Nota (opcional)'), 'Llanta ponchada.')
    await user.click(within(formulario).getByRole('button', { name: 'Confirmar devolución' }))

    await esperarAviso(
      `Devolución registrada: ${nombreExcavadora} quedó en mantenimiento en la bodega. Cargo por retraso: L 13,500.00.`,
    )
    expect(bodiesSentTo(fetchSpy, devolucionUrl)).toEqual([
      { condicion: 'con_danos', nota: 'Llanta ponchada.' },
    ])
    const tabla = screen.getByRole('table', { name: 'Líneas del alquiler' })
    await waitFor(() =>
      expect(within(tabla).getAllByRole('row')[1]).toHaveTextContent(
        /DevueltaCargo por retraso: L 13,500\.00$/,
      ),
    )
    expect(within(seccion).getAllByRole('listitem')).toHaveLength(1)
  })

  it('DEV-08: cancelar cierra el formulario y vuelve al botón sin llamar a la API', async () => {
    const { user, fetchSpy, seccion, formulario } = await abrirFormulario({
      'GET /api/alquileres/12': { status: 200, body: entregado },
    })

    await user.click(within(formulario).getByRole('button', { name: 'Cancelar' }))

    expect(within(seccion).queryByRole('form')).not.toBeInTheDocument()
    expect(
      within(seccion).getByRole('button', {
        name: `Registrar devolución de ${nombreExcavadora}`,
      }),
    ).toHaveFocus()
    expect(bodiesSentTo(fetchSpy, devolucionUrl)).toEqual([])
  })

  it('DEV-09: muestra junto a la línea el rechazo de la API', async () => {
    const { user, seccion, formulario } = await abrirFormulario({
      'GET /api/alquileres/12': { status: 200, body: entregado },
      [`POST ${devolucionUrl}`]: {
        status: 409,
        body: {
          error: { codigo: 'LINEA_NO_DEVOLVIBLE', mensaje: 'La línea ya se devolvió.' },
        },
      },
    })

    await user.click(within(formulario).getByRole('radio', { name: 'En buen estado' }))
    await user.click(within(formulario).getByRole('button', { name: 'Confirmar devolución' }))

    const [linea] = within(seccion).getAllByRole('listitem')
    expect(await within(linea).findByRole('alert')).toHaveTextContent('La línea ya se devolvió.')
  })

  it('DEV-10: devolver la última línea anuncia la factura emitida, con su enlace, y el detalle la enlaza', async () => {
    const soloCompactadora = conLineas(entregado.lineas[1])
    const devuelto: Alquiler = {
      ...soloCompactadora,
      estado: 'devuelto',
      vencido: false,
      lineas: [{ ...entregado.lineas[1], estado: 'devuelta', cargoPorRetraso: '0.00' }],
      factura: { id: 5, numero: 'EQ-000001', total: '2070.58' },
    }
    const { user } = renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': [
        { status: 200, body: soloCompactadora },
        { status: 200, body: devuelto },
      ],
      'POST /api/alquileres/12/lineas/31/devolucion': { status: 200, body: devuelto },
    })
    const seccion = await seccionDeDevoluciones()
    await user.click(
      within(seccion).getByRole('button', {
        name: 'Registrar devolución de COM-001 · Rodo compactador',
      }),
    )
    const formulario = within(seccion).getByRole('form', {
      name: 'Devolución de COM-001 · Rodo compactador',
    })

    await user.click(within(formulario).getByRole('radio', { name: 'En buen estado' }))
    await user.click(within(formulario).getByRole('button', { name: 'Confirmar devolución' }))

    const avisos = await esperarAviso(
      'Devolución registrada: COM-001 · Rodo compactador quedó disponible en la bodega. Cargo por retraso: L 0.00. Se emitió la factura EQ-000001.',
    )
    expect(within(avisos).getByRole('link', { name: 'Ver la factura EQ-000001' })).toHaveAttribute(
      'href',
      '/facturas/5',
    )
    expect(await screen.findByRole('link', { name: 'EQ-000001' })).toHaveAttribute(
      'href',
      '/facturas/5',
    )
    expect(within(seccion).getByText('No quedan equipos en la obra.')).toBeInTheDocument()
  })
})
