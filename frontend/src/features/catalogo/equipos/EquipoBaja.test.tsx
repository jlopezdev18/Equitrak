import type { Equipo } from '@equitrak/shared'
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { admin, bodiesSentTo, compactadora, renderEquiposRoute } from './testing.tsx'

const fueraDeServicio: Equipo = {
  ...compactadora,
  estadoFisico: 'fuera_de_servicio',
  estadoMostrado: 'fuera_de_servicio',
}

/** Texto del estado en la ficha del equipo. */
function estadoEnLaFicha() {
  const ficha = screen.getAllByRole('definition')[0].closest('dl')
  if (!ficha) throw new Error('No hay ficha del equipo.')
  const estado = within(ficha)
    .getAllByRole('term')
    .find(({ textContent }) => textContent === 'Estado')
  return estado?.nextElementSibling?.textContent
}

describe('Dar de baja y reactivar un equipo', () => {
  it('BAJ-01: un empleado no ve las acciones de baja ni de reactivación', async () => {
    renderEquiposRoute('/equipos/6', { 'GET /api/equipos/6': { status: 200, body: compactadora } })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Rodo compactador BW 120' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Dar de baja' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Dar de baja' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reactivar' })).not.toBeInTheDocument()
  })

  it('BAJ-02: exige el motivo de la baja sin llamar a la API', async () => {
    const { user, fetchSpy } = renderEquiposRoute(
      '/equipos/6',
      { 'GET /api/equipos/6': { status: 200, body: compactadora } },
      admin,
    )

    expect(await screen.findByRole('heading', { level: 2, name: 'Dar de baja' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Dar de baja' }))

    const motivo = screen.getByLabelText('Motivo de la baja')
    expect(motivo).toHaveAccessibleDescription('Por favor, indique el motivo de la baja.')
    expect(motivo).toHaveAttribute('aria-invalid', 'true')
    expect(motivo).toHaveFocus()
    expect(bodiesSentTo(fetchSpy, 'POST', '/api/equipos/6/baja')).toEqual([])
  })

  it('BAJ-03: el admin da de baja el equipo con su motivo y pasa a fuera de servicio', async () => {
    const { user, fetchSpy } = renderEquiposRoute(
      '/equipos/6',
      {
        'GET /api/equipos/6': [
          { status: 200, body: compactadora },
          { status: 200, body: fueraDeServicio },
        ],
        'POST /api/equipos/6/baja': {
          status: 200,
          body: { estadoFisico: 'fuera_de_servicio', ubicacionDeclarada: 'Taller' },
        },
      },
      admin,
    )

    await user.type(await screen.findByLabelText('Motivo de la baja'), ' Motor fundido. ')
    await user.click(screen.getByRole('button', { name: 'Dar de baja' }))

    const confirmacion = screen.getByRole('group', { name: 'Confirmar la baja' })
    expect(confirmacion).toHaveTextContent(
      'Rodo compactador BW 120 pasará a fuera de servicio y dejará de poder alquilarse.',
    )
    expect(bodiesSentTo(fetchSpy, 'POST', '/api/equipos/6/baja')).toEqual([])
    expect(within(confirmacion).getByRole('button', { name: 'Confirmar baja' })).toHaveFocus()
    await user.click(within(confirmacion).getByRole('button', { name: 'Confirmar baja' }))

    expect(await screen.findByText('Equipo dado de baja.')).toHaveAttribute('role', 'status')
    expect(bodiesSentTo(fetchSpy, 'POST', '/api/equipos/6/baja')).toEqual([
      { motivo: 'Motor fundido.' },
    ])
    await waitFor(() => expect(estadoEnLaFicha()).toBe('Fuera de servicio'))
    expect(screen.queryByLabelText('Motivo de la baja')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reactivar' })).toBeInTheDocument()
  })

  it('BAJ-04: cancelar la confirmación vuelve al formulario sin llamar a la API', async () => {
    const { user, fetchSpy } = renderEquiposRoute(
      '/equipos/6',
      { 'GET /api/equipos/6': { status: 200, body: compactadora } },
      admin,
    )

    await user.type(await screen.findByLabelText('Motivo de la baja'), 'Motor fundido.')
    await user.click(screen.getByRole('button', { name: 'Dar de baja' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('group', { name: 'Confirmar la baja' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Motivo de la baja')).toHaveValue('Motor fundido.')
    expect(screen.getByRole('button', { name: 'Dar de baja' })).toHaveFocus()
    expect(bodiesSentTo(fetchSpy, 'POST', '/api/equipos/6/baja')).toEqual([])
  })

  it('BAJ-05: muestra el error que devuelve la API y conserva el motivo', async () => {
    const { user } = renderEquiposRoute(
      '/equipos/6',
      {
        'GET /api/equipos/6': { status: 200, body: compactadora },
        'POST /api/equipos/6/baja': {
          status: 409,
          body: {
            error: {
              codigo: 'TRANSICION_NO_PERMITIDA',
              mensaje: 'Un equipo fuera de servicio no puede pasar a fuera de servicio.',
            },
          },
        },
      },
      admin,
    )

    await user.type(await screen.findByLabelText('Motivo de la baja'), 'Motor fundido.')
    await user.click(screen.getByRole('button', { name: 'Dar de baja' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar baja' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Un equipo fuera de servicio no puede pasar a fuera de servicio.',
    )
    expect(screen.getByLabelText('Motivo de la baja')).toHaveValue('Motor fundido.')
  })

  it('BAJ-06: el admin reactiva un equipo fuera de servicio, que vuelve a estar disponible', async () => {
    const { user, fetchSpy } = renderEquiposRoute(
      '/equipos/6',
      {
        'GET /api/equipos/6': [
          { status: 200, body: fueraDeServicio },
          {
            status: 200,
            body: {
              ...compactadora,
              estadoFisico: 'disponible',
              estadoMostrado: 'disponible',
              ubicacionDeclarada: 'Bodega',
            },
          },
        ],
        'POST /api/equipos/6/reactivacion': {
          status: 200,
          body: { estadoFisico: 'disponible', ubicacionDeclarada: 'Bodega' },
        },
      },
      admin,
    )

    expect(await screen.findByRole('heading', { level: 2, name: 'Reactivar equipo' })).toBeVisible()
    expect(screen.queryByLabelText('Motivo de la baja')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Nota de la reactivación (opcional)'), 'Motor reparado.')
    await user.click(screen.getByRole('button', { name: 'Reactivar' }))

    expect(await screen.findByText('Equipo reactivado.')).toHaveAttribute('role', 'status')
    expect(bodiesSentTo(fetchSpy, 'POST', '/api/equipos/6/reactivacion')).toEqual([
      { nota: 'Motor reparado.' },
    ])
    await waitFor(() => expect(estadoEnLaFicha()).toBe('Disponible'))
    expect(screen.getByRole('button', { name: 'Dar de baja' })).toBeInTheDocument()
  })

  it('BAJ-07: sin conexión muestra el aviso y no cambia el estado', async () => {
    const { user } = renderEquiposRoute(
      '/equipos/6',
      {
        'GET /api/equipos/6': { status: 200, body: fueraDeServicio },
        'POST /api/equipos/6/reactivacion': 'offline',
      },
      admin,
    )

    await user.click(await screen.findByRole('button', { name: 'Reactivar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor.',
    )
    expect(estadoEnLaFicha()).toBe('Fuera de servicio')
  })
})
