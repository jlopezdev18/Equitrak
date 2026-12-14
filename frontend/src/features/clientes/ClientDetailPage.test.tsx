import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { account, noSession } from '../../test/api.ts'
import { bodiesSentTo, client, renderClientRoute } from './testing.tsx'

function detailTerm(term: string) {
  return screen.getByText(term, { selector: 'dt' }).nextElementSibling?.textContent
}

describe('Detalle de cliente', () => {
  it('CLI-11: muestra los datos del cliente y su estado', async () => {
    renderClientRoute('/clientes/7', { 'GET /api/clientes/7': { status: 200, body: client } })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Constructora Lempira' }),
    ).toBeInTheDocument()
    expect(detailTerm('Tipo')).toBe('Empresa')
    expect(detailTerm('Documento')).toBe('0801-1990-12345')
    expect(detailTerm('Teléfono')).toBe('+504 9999-0000')
    expect(detailTerm('Dirección')).toBe('Colonia Palmira, Tegucigalpa')
    expect(detailTerm('Estado')).toBe('Activo')
    expect(screen.getByRole('link', { name: 'Editar' })).toHaveAttribute(
      'href',
      '/clientes/7/editar',
    )
    const migas = screen.getByRole('navigation', { name: 'Migas de pan' })
    expect(within(migas).getByRole('link', { name: 'Clientes' })).toHaveAttribute(
      'href',
      '/clientes',
    )
  })

  it('CLI-12: marca el cliente como inactivo y luego lo reactiva', async () => {
    const inactive = { ...client, activo: false }
    const { user, fetchSpy } = renderClientRoute('/clientes/7', {
      'GET /api/clientes/7': [
        { status: 200, body: client },
        { status: 200, body: inactive },
        { status: 200, body: client },
      ],
      'PUT /api/clientes/7/activo': [
        { status: 200, body: inactive },
        { status: 200, body: client },
      ],
    })

    await user.click(await screen.findByRole('button', { name: 'Marcar como inactivo' }))

    expect(await screen.findByRole('button', { name: 'Reactivar' })).toBeInTheDocument()
    expect(detailTerm('Estado')).toBe('Inactivo')
    expect(screen.getByText('El cliente quedó inactivo.')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Este cliente está inactivo: no aparece al crear alquileres, pero conserva su historial.',
      ),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reactivar' }))

    expect(await screen.findByRole('button', { name: 'Marcar como inactivo' })).toBeInTheDocument()
    expect(screen.getByText('El cliente está activo de nuevo.')).toBeInTheDocument()
    expect(bodiesSentTo(fetchSpy, '/api/clientes/7/activo')).toEqual([
      { activo: false },
      { activo: true },
    ])
  })

  it('CLI-12: avisa si no se pudo cambiar el estado', async () => {
    const { user } = renderClientRoute('/clientes/7', {
      'GET /api/clientes/7': { status: 200, body: client },
      'PUT /api/clientes/7/activo': 'offline',
    })

    await user.click(await screen.findByRole('button', { name: 'Marcar como inactivo' }))

    expect(await screen.findByText(/No se pudo conectar con el servidor/)).toBeInTheDocument()
    expect(detailTerm('Estado')).toBe('Activo')
  })

  it('CLI-13: un cliente que no existe muestra un aviso dentro del layout', async () => {
    renderClientRoute('/clientes/999', {
      'GET /api/clientes/999': {
        status: 404,
        body: { error: { codigo: 'NO_ENCONTRADO', mensaje: 'El cliente no existe.' } },
      },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Cliente no encontrado' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a clientes' })).toBeInTheDocument()
  })

  it('CLI-13: con la sesión caducada lleva al login', async () => {
    const { router } = renderClientRoute('/clientes', {
      'GET /api/auth/yo': [{ status: 200, body: account }, noSession],
      'GET /api/clientes': noSession,
    })

    expect(await screen.findByRole('form', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })
})
