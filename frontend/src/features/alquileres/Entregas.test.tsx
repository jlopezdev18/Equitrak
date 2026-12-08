import type { Alquiler, LineaDeAlquiler } from '@equitrak/shared'
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { alquiler, bodiesSentTo, dia, renderAlquileresRoute } from './testing.tsx'

const [excavadora, compactadora] = alquiler.lineas

/** Alquiler 12 con una línea que empieza hoy y otra que empieza en 3 días. */
const reservado: Alquiler = {
  ...alquiler,
  lineas: [
    { ...excavadora, fechaInicio: dia(0), fechaFin: dia(2) },
    { ...compactadora, fechaInicio: dia(3), fechaFin: dia(3) },
  ],
}

function conLineas(...lineas: LineaDeAlquiler[]): Alquiler {
  return { ...reservado, lineas }
}

const entregado: Alquiler = {
  ...reservado,
  estado: 'entregado',
  lineas: [{ ...reservado.lineas[0], estado: 'entregada' }, reservado.lineas[1]],
}

const entregaUrl = '/api/alquileres/12/lineas/30/entrega'

function seccionDeEntregas() {
  return screen.findByRole('region', { name: 'Entregas' })
}

/** Abre el detalle y pulsa «Registrar entrega» en la línea de la excavadora. */
async function abrirConfirmacion(responses: Parameters<typeof renderAlquileresRoute>[1]) {
  const render = renderAlquileresRoute('/alquileres/12', responses)
  const seccion = await seccionDeEntregas()
  await render.user.click(
    within(seccion).getByRole('button', {
      name: 'Registrar entrega de EXC-001 · Excavadora CAT 320',
    }),
  )
  return { ...render, seccion }
}

describe('Registrar la entrega de una línea', () => {
  it('ENT-01: ofrece «Registrar entrega» en las líneas reservadas que ya empezaron y avisa en las demás', async () => {
    renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': { status: 200, body: reservado },
    })

    const seccion = await seccionDeEntregas()
    expect(within(seccion).getAllByRole('button', { name: /^Registrar entrega/ })).toHaveLength(1)
    const [hoy, despues] = within(seccion).getAllByRole('listitem')
    expect(hoy).toHaveTextContent('EXC-001 · Excavadora CAT 320')
    expect(within(hoy).getByRole('button', { name: /Registrar entrega/ })).toBeInTheDocument()
    expect(despues).toHaveTextContent('COM-001 · Rodo compactador')
    expect(despues).toHaveTextContent(/Se entrega desde el \d+ \w+\.? \d{4}\./)
    expect(within(despues).queryByRole('button')).not.toBeInTheDocument()
  })

  it('ENT-02: no ofrece entregas en las líneas entregadas o canceladas', async () => {
    renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': {
        status: 200,
        body: conLineas(
          { ...reservado.lineas[0], estado: 'entregada' },
          { ...reservado.lineas[1], estado: 'cancelada' },
        ),
      },
    })

    const seccion = await seccionDeEntregas()
    expect(within(seccion).queryByRole('listitem')).not.toBeInTheDocument()
    expect(within(seccion).getByText('No quedan líneas por entregar.')).toBeInTheDocument()
  })

  it('ENT-03: un alquiler cancelado no muestra la sección de entregas', async () => {
    renderAlquileresRoute('/alquileres/12', {
      'GET /api/alquileres/12': {
        status: 200,
        body: {
          ...conLineas(
            { ...reservado.lineas[0], estado: 'cancelada' },
            { ...reservado.lineas[1], estado: 'cancelada' },
          ),
          estado: 'cancelado',
        },
      },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alquiler n.º 12' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Entregas' })).not.toBeInTheDocument()
  })

  it('ENT-04: pide confirmación y registra la entrega, que deja la línea entregada', async () => {
    const { user, fetchSpy, seccion } = await abrirConfirmacion({
      'GET /api/alquileres/12': [
        { status: 200, body: reservado },
        { status: 200, body: entregado },
      ],
      [`POST ${entregaUrl}`]: { status: 200, body: entregado },
    })

    const confirmacion = within(seccion).getByRole('group', {
      name: 'Confirmar la entrega de EXC-001 · Excavadora CAT 320',
    })
    expect(confirmacion).toHaveTextContent('El equipo pasará a alquilado en la obra.')
    expect(within(confirmacion).getByRole('button', { name: 'Confirmar entrega' })).toHaveFocus()
    expect(bodiesSentTo(fetchSpy, entregaUrl)).toEqual([])
    await user.click(within(confirmacion).getByRole('button', { name: 'Confirmar entrega' }))

    expect(
      await screen.findByText(
        'Entrega registrada: EXC-001 · Excavadora CAT 320 está alquilado en la obra.',
      ),
    ).toHaveAttribute('role', 'status')
    expect(bodiesSentTo(fetchSpy, entregaUrl)).toEqual([{}])
    const tabla = screen.getByRole('table', { name: 'Líneas del alquiler' })
    await waitFor(() =>
      expect(within(tabla).getAllByRole('row')[1]).toHaveTextContent(/Entregada$/),
    )
    expect(screen.getByText('Entregado')).toBeInTheDocument()
    expect(within(seccion).getAllByRole('listitem')).toHaveLength(1)
    expect(within(seccion).queryByRole('button')).not.toBeInTheDocument()
  })

  it('ENT-05: cancelar la confirmación vuelve al botón sin llamar a la API', async () => {
    const { user, fetchSpy, seccion } = await abrirConfirmacion({
      'GET /api/alquileres/12': { status: 200, body: reservado },
    })

    await user.click(within(seccion).getByRole('button', { name: 'Cancelar' }))

    expect(within(seccion).queryByRole('group')).not.toBeInTheDocument()
    expect(
      within(seccion).getByRole('button', {
        name: 'Registrar entrega de EXC-001 · Excavadora CAT 320',
      }),
    ).toHaveFocus()
    expect(bodiesSentTo(fetchSpy, entregaUrl)).toEqual([])
  })

  it('ENT-06: muestra junto a la línea el rechazo de la API y la deja reservada', async () => {
    const { user, seccion } = await abrirConfirmacion({
      'GET /api/alquileres/12': { status: 200, body: reservado },
      [`POST ${entregaUrl}`]: {
        status: 409,
        body: {
          error: {
            codigo: 'EQUIPO_NO_ENTREGABLE',
            mensaje: 'El equipo está en mantenimiento: no se puede entregar.',
          },
        },
      },
    })

    await user.click(within(seccion).getByRole('button', { name: 'Confirmar entrega' }))

    const [linea] = within(seccion).getAllByRole('listitem')
    expect(await within(linea).findByRole('alert')).toHaveTextContent(
      'El equipo está en mantenimiento: no se puede entregar.',
    )
    expect(screen.getByText('Reservado')).toBeInTheDocument()
  })

  it('ENT-07: sin conexión muestra el aviso junto a la línea', async () => {
    const { user, seccion } = await abrirConfirmacion({
      'GET /api/alquileres/12': { status: 200, body: reservado },
      [`POST ${entregaUrl}`]: 'offline',
    })

    await user.click(within(seccion).getByRole('button', { name: 'Confirmar entrega' }))

    expect(await within(seccion).findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor.',
    )
  })
})
