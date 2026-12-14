import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { requestsTo } from '../../../test/api.ts'
import { admin, bodiesSentTo, equipo, renderEquiposRoute } from './testing.tsx'

async function fillNewEquipo(user: UserEvent) {
  await user.selectOptions(await screen.findByLabelText('Categoría'), 'Excavadoras')
  await user.type(screen.getByLabelText('Código interno'), ' EXC-001 ')
  await user.type(screen.getByLabelText('Número de serie'), 'CAT0320D2001')
  await user.type(screen.getByLabelText('Nombre'), 'Excavadora CAT 320')
  await user.type(screen.getByLabelText('Tarifa diaria (L)'), '4,500')
}

const codigoRepetido = {
  status: 409,
  body: {
    error: {
      codigo: 'CODIGO_REPETIDO',
      mensaje: 'Revise los campos marcados.',
      campos: { codigoInterno: 'Ya existe un equipo con este código interno.' },
    },
  },
}

describe('Formulario de equipo', () => {
  it('FRM-01: agrupa los campos en secciones numeradas, con la tarifa en lempiras y las acciones al pie', async () => {
    renderEquiposRoute('/equipos/nuevo', {})

    const datos = await screen.findByRole('group', { name: 'Datos del equipo' })
    for (const etiqueta of ['Categoría', 'Código interno', 'Número de serie', 'Nombre']) {
      expect(within(datos).getByLabelText(etiqueta)).toBeInTheDocument()
    }
    const tarifa = within(screen.getByRole('group', { name: 'Tarifa' })).getByLabelText(
      'Tarifa diaria (L)',
    )
    expect(tarifa).toHaveAttribute('inputmode', 'decimal')
    expect(screen.getByText('L', { selector: '[aria-hidden="true"]' })).toBeVisible()
    const acciones = screen.getByRole('group', { name: 'Acciones del formulario' })
    expect(within(acciones).getByRole('button', { name: 'Registrar equipo' })).toHaveAttribute(
      'type',
      'submit',
    )
    expect(within(acciones).getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/equipos',
    )
    const migas = screen.getByRole('navigation', { name: 'Migas de pan' })
    expect(within(migas).getByRole('link', { name: 'Equipos' })).toHaveAttribute('href', '/equipos')
  })

  it('EQU-07: un empleado da de alta el equipo con la tarifa normalizada y abre su detalle', async () => {
    const { user, router, fetchSpy } = renderEquiposRoute('/equipos/nuevo', {
      'POST /api/equipos': { status: 201, body: equipo },
      'GET /api/equipos/5': { status: 200, body: equipo },
    })

    await fillNewEquipo(user)
    await user.click(screen.getByRole('button', { name: 'Registrar equipo' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Excavadora CAT 320' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/equipos/5')
    expect(bodiesSentTo(fetchSpy, 'POST', '/api/equipos')).toEqual([
      {
        categoriaId: 2,
        codigoInterno: 'EXC-001',
        numeroSerie: 'CAT0320D2001',
        nombre: 'Excavadora CAT 320',
        tarifaDiaria: '4500.00',
      },
    ])
  })

  it('EQU-08: muestra cada error junto a su campo sin llamar a la API', async () => {
    const { user, fetchSpy } = renderEquiposRoute('/equipos/nuevo', {})

    await user.type(await screen.findByLabelText('Tarifa diaria (L)'), '0')
    await user.click(screen.getByRole('button', { name: 'Registrar equipo' }))

    const categoria = screen.getByLabelText('Categoría')
    expect(categoria).toHaveAccessibleDescription('Por favor, elija la categoría del equipo.')
    expect(categoria).toHaveAttribute('aria-invalid', 'true')
    expect(categoria).toHaveFocus()
    expect(screen.getByLabelText('Código interno')).toHaveAccessibleDescription(
      'Por favor, ingrese el código interno.',
    )
    expect(screen.getByLabelText('Número de serie')).toHaveAccessibleDescription(
      'Por favor, ingrese el número de serie.',
    )
    expect(screen.getByLabelText('Nombre')).toHaveAccessibleDescription(
      'Por favor, ingrese el nombre del equipo.',
    )
    expect(screen.getByLabelText('Tarifa diaria (L)')).toHaveAccessibleDescription(
      'Ingrese la tarifa en lempiras, mayor que 0 y con hasta 2 decimales (ej. 1500.00).',
    )
    expect(requestsTo(fetchSpy, '/api/equipos')).toHaveLength(0)
  })

  it('EQU-09: un código interno repetido muestra el error de la API junto al campo', async () => {
    const { user } = renderEquiposRoute('/equipos/nuevo', { 'POST /api/equipos': codigoRepetido })

    await fillNewEquipo(user)
    await user.click(screen.getByRole('button', { name: 'Registrar equipo' }))

    const codigo = screen.getByLabelText('Código interno')
    expect(await screen.findByText('Ya existe un equipo con este código interno.')).toBeVisible()
    expect(codigo).toHaveAccessibleDescription('Ya existe un equipo con este código interno.')
    expect(codigo).toHaveFocus()
    expect(codigo).toHaveValue(' EXC-001 ')
    expect(screen.getByRole('alert')).toHaveTextContent('Revise los campos marcados.')
  })

  it('EQU-09: avisa si no se pudo conectar con el servidor', async () => {
    const { user } = renderEquiposRoute('/equipos/nuevo', { 'POST /api/equipos': 'offline' })

    await fillNewEquipo(user)
    await user.click(screen.getByRole('button', { name: 'Registrar equipo' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor. Revise su conexión e inténtelo de nuevo.',
    )
  })

  it('EQU-07: avisa si aún no hay categorías para elegir', async () => {
    renderEquiposRoute('/equipos/nuevo', { 'GET /api/categorias': { status: 200, body: [] } })

    expect(
      await screen.findByText(
        'Aún no hay categorías. Un admin debe crearlas antes de registrar equipos.',
      ),
    ).toBeInTheDocument()
  })

  it('EQU-10: un empleado edita el equipo sin poder cambiar la tarifa y vuelve al detalle', async () => {
    const editado = { ...equipo, nombre: 'Excavadora CAT 320 GC' }
    const { user, router, fetchSpy } = renderEquiposRoute('/equipos/5/editar', {
      'GET /api/equipos/5': [
        { status: 200, body: equipo },
        { status: 200, body: editado },
      ],
      'PUT /api/equipos/5': { status: 200, body: editado },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Editar equipo' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Categoría')).toHaveValue('2')
    const tarifa = screen.getByLabelText('Tarifa diaria (L)')
    expect(tarifa).toHaveValue('4500.00')
    expect(tarifa).toHaveAttribute('readonly')
    expect(tarifa).toHaveAccessibleDescription('Solo un admin puede cambiar la tarifa diaria.')
    const nombre = screen.getByLabelText('Nombre')
    await user.clear(nombre)
    await user.type(nombre, 'Excavadora CAT 320 GC')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Excavadora CAT 320 GC' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/equipos/5')
    expect(bodiesSentTo(fetchSpy, 'PUT', '/api/equipos/5')).toEqual([
      {
        categoriaId: 2,
        codigoInterno: 'EXC-001',
        numeroSerie: 'CAT0320D2001',
        nombre: 'Excavadora CAT 320 GC',
        tarifaDiaria: '4500.00',
      },
    ])
  })

  it('EQU-11: el admin cambia la tarifa diaria', async () => {
    const { user, fetchSpy } = renderEquiposRoute(
      '/equipos/5/editar',
      {
        'GET /api/equipos/5': { status: 200, body: equipo },
        'PUT /api/equipos/5': { status: 200, body: { ...equipo, tarifaDiaria: '5200.75' } },
      },
      admin,
    )

    const tarifa = await screen.findByLabelText('Tarifa diaria (L)')
    expect(tarifa).not.toHaveAttribute('readonly')
    await user.clear(tarifa)
    await user.type(tarifa, '5200.75')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await screen.findByRole('heading', { level: 1, name: 'Excavadora CAT 320' })
    expect(bodiesSentTo(fetchSpy, 'PUT', '/api/equipos/5')).toMatchObject([
      { tarifaDiaria: '5200.75' },
    ])
  })

  it('EQU-12: si la API rechaza el cambio de tarifa (403), el error aparece junto a la tarifa', async () => {
    const mensaje = 'Solo un admin puede cambiar la tarifa diaria.'
    const { user } = renderEquiposRoute(
      '/equipos/5/editar',
      {
        'GET /api/equipos/5': { status: 200, body: equipo },
        'PUT /api/equipos/5': {
          status: 403,
          body: {
            error: { codigo: 'ACCESO_DENEGADO', mensaje, campos: { tarifaDiaria: mensaje } },
          },
        },
      },
      admin,
    )

    const tarifa = await screen.findByLabelText('Tarifa diaria (L)')
    await user.clear(tarifa)
    await user.type(tarifa, '100')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(tarifa).toHaveAccessibleDescription(mensaje))
    expect(screen.getByRole('alert')).toHaveTextContent(mensaje)
    expect(tarifa).toHaveFocus()
  })

  it('EQU-10: «Cancelar» vuelve al detalle sin guardar', async () => {
    const { user, router } = renderEquiposRoute('/equipos/5/editar', {
      'GET /api/equipos/5': { status: 200, body: equipo },
    })

    await user.click(await screen.findByRole('link', { name: 'Cancelar' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Excavadora CAT 320' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/equipos/5')
  })
})
