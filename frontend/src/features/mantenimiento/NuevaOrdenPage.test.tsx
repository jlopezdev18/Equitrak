import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { esperarAviso } from '../../test/avisos.ts'
import { bodiesSentTo, opciones, ordenAbierta, renderMantenimientoRoute } from './testing.tsx'

const conOpciones = { 'GET /api/ordenes-mantenimiento/opciones': { status: 200, body: opciones } }

describe('Abrir una orden de mantenimiento', () => {
  it('FRM-04: agrupa los campos en secciones numeradas, con las acciones al pie', async () => {
    renderMantenimientoRoute('/mantenimiento/nueva', conOpciones)

    const equipoYTipo = await screen.findByRole('group', { name: 'Equipo y tipo de orden' })
    expect(within(equipoYTipo).getByLabelText('Equipo')).toBeInTheDocument()
    expect(within(equipoYTipo).getByLabelText('Tipo')).toBeInTheDocument()
    const trabajo = screen.getByRole('group', { name: 'Trabajo a realizar' })
    expect(within(trabajo).getByLabelText('Descripción')).toBeInTheDocument()
    const acciones = screen.getByRole('group', { name: 'Acciones del formulario' })
    expect(within(acciones).getByRole('button', { name: 'Abrir orden' })).toBeInTheDocument()
    expect(within(acciones).getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/mantenimiento',
    )
    const migas = screen.getByRole('navigation', { name: 'Migas de pan' })
    expect(within(migas).getByRole('link', { name: 'Mantenimiento' })).toHaveAttribute(
      'href',
      '/mantenimiento',
    )
  })

  it('FRM-04: desde el detalle de un equipo, «Cancelar» vuelve a él', async () => {
    renderMantenimientoRoute('/mantenimiento/nueva?equipo=6', conOpciones)

    const acciones = await screen.findByRole('group', { name: 'Acciones del formulario' })
    expect(within(acciones).getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/equipos/6',
    )
  })

  it('MAN-05: ofrece los equipos que pueden recibir una orden y los dos tipos', async () => {
    renderMantenimientoRoute('/mantenimiento/nueva', conOpciones)

    const equipo = await screen.findByLabelText('Equipo')
    expect(
      within(equipo)
        .getAllByRole('option')
        .map(({ textContent }) => textContent),
    ).toEqual([
      'Elija un equipo',
      'COM-001 · Rodo compactador (en mantenimiento)',
      'EXC-001 · Excavadora CAT 320',
    ])
    const tipo = screen.getByLabelText('Tipo')
    expect(
      within(tipo)
        .getAllByRole('option')
        .map(({ textContent }) => textContent),
    ).toEqual(['Elija el tipo', 'Correctiva', 'Preventiva'])
    expect(
      screen.getByText('El equipo pasará a «En mantenimiento» hasta que se cierre la orden.'),
    ).toBeInTheDocument()
  })

  it('MAN-06: abre la orden con el id numérico del equipo y muestra su detalle', async () => {
    const { user, fetchSpy, router } = renderMantenimientoRoute('/mantenimiento/nueva', {
      ...conOpciones,
      'POST /api/ordenes-mantenimiento': { status: 201, body: ordenAbierta },
      'GET /api/ordenes-mantenimiento/3': { status: 200, body: ordenAbierta },
    })

    await user.selectOptions(await screen.findByLabelText('Equipo'), 'EXC-001 · Excavadora CAT 320')
    await user.selectOptions(screen.getByLabelText('Tipo'), 'Correctiva')
    await user.type(screen.getByLabelText('Descripción'), '  Cambio de mangueras hidráulicas ')
    await user.click(screen.getByRole('button', { name: 'Abrir orden' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Orden de mantenimiento n.º 3' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/mantenimiento/3')
    expect(bodiesSentTo(fetchSpy, 'POST', '/api/ordenes-mantenimiento')).toEqual([
      { equipoId: 5, tipo: 'correctiva', descripcion: 'Cambio de mangueras hidráulicas' },
    ])
  })

  it('AVI-02: confirma la orden abierta con un aviso', async () => {
    const { user } = renderMantenimientoRoute('/mantenimiento/nueva', {
      ...conOpciones,
      'POST /api/ordenes-mantenimiento': { status: 201, body: ordenAbierta },
      'GET /api/ordenes-mantenimiento/3': { status: 200, body: ordenAbierta },
    })

    await user.selectOptions(await screen.findByLabelText('Equipo'), 'EXC-001 · Excavadora CAT 320')
    await user.selectOptions(screen.getByLabelText('Tipo'), 'Correctiva')
    await user.type(screen.getByLabelText('Descripción'), 'Cambio de mangueras hidráulicas')
    await user.click(screen.getByRole('button', { name: 'Abrir orden' }))

    await esperarAviso(
      'Orden n.º 3 abierta: EXC-001 · Excavadora CAT 320 queda en mantenimiento hasta cerrarla.',
    )
  })

  it('MAN-07: exige cada campo junto a él, enfoca el primero y no llama a la API', async () => {
    const { user, fetchSpy } = renderMantenimientoRoute('/mantenimiento/nueva', conOpciones)

    await user.click(await screen.findByRole('button', { name: 'Abrir orden' }))

    const equipo = screen.getByLabelText('Equipo')
    expect(equipo).toHaveAccessibleDescription('Por favor, elija el equipo.')
    expect(equipo).toHaveAttribute('aria-invalid', 'true')
    expect(equipo).toHaveFocus()
    expect(screen.getByLabelText('Tipo')).toHaveAccessibleDescription(
      'Por favor, elija el tipo de mantenimiento.',
    )
    expect(screen.getByLabelText('Descripción')).toHaveAccessibleDescription(
      'Por favor, describa el trabajo.',
    )
    expect(bodiesSentTo(fetchSpy, 'POST', '/api/ordenes-mantenimiento')).toEqual([])
  })

  it('MAN-08: muestra junto al equipo el rechazo de la API', async () => {
    const { user } = renderMantenimientoRoute('/mantenimiento/nueva', {
      ...conOpciones,
      'POST /api/ordenes-mantenimiento': {
        status: 409,
        body: {
          error: {
            codigo: 'EQUIPO_NO_DISPONIBLE',
            mensaje: 'El equipo no puede recibir una orden de mantenimiento.',
            campos: { equipoId: 'El equipo está alquilado: registre antes su devolución.' },
          },
        },
      },
    })

    await user.selectOptions(await screen.findByLabelText('Equipo'), 'EXC-001 · Excavadora CAT 320')
    await user.selectOptions(screen.getByLabelText('Tipo'), 'Preventiva')
    await user.type(screen.getByLabelText('Descripción'), 'Cambio de aceite')
    await user.click(screen.getByRole('button', { name: 'Abrir orden' }))

    expect(
      await screen.findByText('El equipo está alquilado: registre antes su devolución.'),
    ).toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'El equipo no puede recibir una orden de mantenimiento.',
    )
    expect(screen.getByLabelText('Equipo')).toHaveAccessibleDescription(
      'El equipo está alquilado: registre antes su devolución.',
    )
    expect(screen.getByLabelText('Equipo')).toHaveFocus()
  })

  it('MAN-09: llega con el equipo elegido desde su detalle', async () => {
    renderMantenimientoRoute('/mantenimiento/nueva?equipo=6', conOpciones)

    expect(await screen.findByLabelText('Equipo')).toHaveDisplayValue(
      'COM-001 · Rodo compactador (en mantenimiento)',
    )
  })

  it('MAN-10: sin equipos que puedan recibir una orden lo avisa', async () => {
    renderMantenimientoRoute('/mantenimiento/nueva', {
      'GET /api/ordenes-mantenimiento/opciones': { status: 200, body: { equipos: [] } },
    })

    expect(
      await screen.findByText(
        'No hay equipos disponibles ni en mantenimiento sin orden: no se puede abrir ninguna.',
      ),
    ).toBeInTheDocument()
  })
})
