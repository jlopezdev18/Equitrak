import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { account, noSession } from '../../test/api.ts'
import {
  alquilerDelCliente,
  alquileresDelClienteUrl,
  bodiesSentTo,
  client,
  paginaDeAlquileres,
  renderClientRoute,
} from './testing.tsx'

function detailTerm(term: string) {
  return screen.getByText(term, { selector: 'dt' }).nextElementSibling?.textContent
}

describe('Detalle de cliente', () => {
  it('CLI-11: muestra los datos del cliente y su estado', async () => {
    renderClientRoute('/clientes/7', { 'GET /api/clientes/7': { status: 200, body: client } })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Constructora Lempira' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Registrado el 01 de diciembre de 2026')).toBeInTheDocument()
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

  it('DET-01: lista los alquileres del cliente, del más reciente al más antiguo, con su estado y su total', async () => {
    const entregado = {
      ...alquilerDelCliente,
      id: 9,
      obra: 'Bodega central',
      fechaInicio: '2026-11-02',
      fechaFin: '2026-11-04',
      estado: 'entregado' as const,
      vencido: true,
      total: '900.00',
    }
    renderClientRoute('/clientes/7', {
      'GET /api/clientes/7': { status: 200, body: client },
      [`GET ${alquileresDelClienteUrl(7)}`]: paginaDeAlquileres([alquilerDelCliente, entregado]),
    })

    const lista = await screen.findByRole('list', { name: 'Alquileres' })
    expect(
      within(lista)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent),
    ).toEqual([
      'Alquiler n.º 12Residencial Los PinosDel 10 dic 2026 al 12 dic 2026ReservadoTotal: L 15,300.50',
      'Alquiler n.º 9Bodega centralDel 2 nov 2026 al 4 nov 2026EntregadoVencidoTotal: L 900.00',
    ])
    expect(within(lista).getByRole('link', { name: 'Alquiler n.º 12' })).toHaveAttribute(
      'href',
      '/alquileres/12',
    )
    expect(screen.queryByRole('link', { name: 'Ver todos sus alquileres' })).not.toBeInTheDocument()
  })

  it('DET-02: con más alquileres de los que caben enlaza a la lista filtrada por el cliente', async () => {
    renderClientRoute('/clientes/7', {
      'GET /api/clientes/7': { status: 200, body: client },
      [`GET ${alquileresDelClienteUrl(7)}`]: paginaDeAlquileres(
        [alquilerDelCliente, { ...alquilerDelCliente, id: 11 }],
        { total: 25 },
      ),
    })

    expect(await screen.findByText('Se muestran los 2 más recientes de 25.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver todos sus alquileres' })).toHaveAttribute(
      'href',
      '/alquileres?cliente=7',
    )
  })

  it('DET-03: un cliente sin alquileres lo indica', async () => {
    renderClientRoute('/clientes/7', { 'GET /api/clientes/7': { status: 200, body: client } })

    expect(await screen.findByText('Este cliente aún no tiene alquileres.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Alquileres' })).not.toBeInTheDocument()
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
