import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { requestsTo } from '../../test/api.ts'
import { bodiesSentTo, client, renderClientRoute } from './testing.tsx'

async function fillNewClient(user: UserEvent) {
  await user.type(await screen.findByLabelText('Nombre'), 'Constructora Lempira')
  await user.click(screen.getByRole('radio', { name: 'Empresa' }))
  await user.type(screen.getByLabelText('Documento (DNI o RTN)'), '0801-1990-12345')
  await user.type(screen.getByLabelText('Teléfono'), '9999-0000')
  await user.type(screen.getByLabelText('Dirección'), 'Colonia Palmira, Tegucigalpa')
}

describe('Formulario de cliente', () => {
  it('FRM-02: agrupa los campos en secciones numeradas, con las acciones al pie', async () => {
    renderClientRoute('/clientes/nuevo', {})

    const datos = await screen.findByRole('group', { name: 'Datos del cliente' })
    expect(within(datos).getByLabelText('Nombre')).toBeInTheDocument()
    expect(within(datos).getByRole('group', { name: 'Tipo de cliente' })).toBeInTheDocument()
    expect(within(datos).getByLabelText('Documento (DNI o RTN)')).toBeInTheDocument()
    const contacto = screen.getByRole('group', { name: 'Contacto' })
    expect(within(contacto).getByLabelText('Teléfono')).toBeInTheDocument()
    expect(within(contacto).getByLabelText('Dirección')).toBeInTheDocument()
    const acciones = screen.getByRole('group', { name: 'Acciones del formulario' })
    expect(within(acciones).getByRole('button', { name: 'Registrar cliente' })).toBeInTheDocument()
    expect(within(acciones).getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/clientes',
    )
    const migas = screen.getByRole('navigation', { name: 'Migas de pan' })
    expect(within(migas).getByRole('link', { name: 'Clientes' })).toHaveAttribute(
      'href',
      '/clientes',
    )
  })

  it('CLI-07: registra el cliente con el teléfono en E.164 y abre su detalle', async () => {
    const { user, router, fetchSpy } = renderClientRoute('/clientes/nuevo', {
      'POST /api/clientes': { status: 201, body: client },
      'GET /api/clientes/7': { status: 200, body: client },
    })

    await fillNewClient(user)
    await user.click(screen.getByRole('button', { name: 'Registrar cliente' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Constructora Lempira' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/clientes/7')
    expect(bodiesSentTo(fetchSpy, '/api/clientes')).toEqual([
      {
        nombre: 'Constructora Lempira',
        tipo: 'empresa',
        documento: '0801-1990-12345',
        telefono: '+50499990000',
        direccion: 'Colonia Palmira, Tegucigalpa',
      },
    ])
  })

  it('CLI-08: muestra cada error junto a su campo sin llamar a la API', async () => {
    const { user, fetchSpy } = renderClientRoute('/clientes/nuevo', {})

    await user.type(await screen.findByLabelText('Teléfono'), '123')
    await user.click(screen.getByRole('button', { name: 'Registrar cliente' }))

    expect(screen.getByLabelText('Nombre')).toHaveAccessibleDescription(
      'Por favor, ingrese el nombre del cliente.',
    )
    expect(screen.getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Nombre')).toHaveFocus()
    expect(screen.getByLabelText('Documento (DNI o RTN)')).toHaveAccessibleDescription(
      'Por favor, ingrese el documento del cliente.',
    )
    expect(screen.getByLabelText('Teléfono')).toHaveAccessibleDescription(
      expect.stringContaining('Por favor, ingrese un teléfono válido'),
    )
    expect(screen.getByLabelText('Dirección')).toHaveAccessibleDescription(
      'Por favor, ingrese la dirección del cliente.',
    )
    expect(requestsTo(fetchSpy, '/api/clientes')).toHaveLength(0)
  })

  it('CLI-06: el tipo es persona por defecto', async () => {
    renderClientRoute('/clientes/nuevo', {})

    expect(await screen.findByRole('radio', { name: 'Persona' })).toBeChecked()
    expect(screen.getByRole('group', { name: 'Tipo de cliente' })).toBeInTheDocument()
  })

  it('CLI-09: un documento repetido muestra el error de la API junto al campo', async () => {
    const { user } = renderClientRoute('/clientes/nuevo', {
      'POST /api/clientes': {
        status: 409,
        body: {
          error: {
            codigo: 'DOCUMENTO_REGISTRADO',
            mensaje: 'Revise los campos marcados.',
            campos: { documento: 'Ya existe un cliente con este documento.' },
          },
        },
      },
    })

    await fillNewClient(user)
    await user.click(screen.getByRole('button', { name: 'Registrar cliente' }))

    const documento = screen.getByLabelText('Documento (DNI o RTN)')
    expect(await screen.findByText('Ya existe un cliente con este documento.')).toBeVisible()
    expect(documento).toHaveAccessibleDescription('Ya existe un cliente con este documento.')
    expect(documento).toHaveFocus()
    expect(screen.getByRole('alert')).toHaveTextContent('Revise los campos marcados.')
  })

  it('CLI-09: avisa si no se pudo conectar con el servidor', async () => {
    const { user } = renderClientRoute('/clientes/nuevo', { 'POST /api/clientes': 'offline' })

    await fillNewClient(user)
    await user.click(screen.getByRole('button', { name: 'Registrar cliente' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor. Revise su conexión e inténtelo de nuevo.',
    )
  })

  it('CLI-10: edita el cliente con sus datos actuales y vuelve al detalle', async () => {
    const edited = { ...client, telefono: '+50488887777' }
    const { user, router, fetchSpy } = renderClientRoute('/clientes/7/editar', {
      'GET /api/clientes/7': [
        { status: 200, body: client },
        { status: 200, body: edited },
      ],
      'PUT /api/clientes/7': { status: 200, body: edited },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Editar cliente' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre')).toHaveValue('Constructora Lempira')
    expect(screen.getByRole('radio', { name: 'Empresa' })).toBeChecked()
    const phone = screen.getByLabelText('Teléfono')
    expect(phone).toHaveValue('+50499990000')
    await user.clear(phone)
    await user.type(phone, '8888 7777')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('+504 8888-7777')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/clientes/7')
    expect(bodiesSentTo(fetchSpy, '/api/clientes/7')).toEqual([
      {
        nombre: 'Constructora Lempira',
        tipo: 'empresa',
        documento: '0801-1990-12345',
        telefono: '+50488887777',
        direccion: 'Colonia Palmira, Tegucigalpa',
      },
    ])
  })

  it('CLI-10: «Cancelar» vuelve sin guardar', async () => {
    const { user, router } = renderClientRoute('/clientes/7/editar', {
      'GET /api/clientes/7': { status: 200, body: client },
    })

    await user.click(await screen.findByRole('link', { name: 'Cancelar' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Constructora Lempira' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/clientes/7')
  })
})
