import type { EntradaHistorial } from '@equitrak/shared'
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { requestsTo } from '../../../test/api.ts'
import { bodiesSentTo, compactadora, paginaDeHistorial, renderEquiposRoute } from './testing.tsx'

const alta: EntradaHistorial = {
  id: 1,
  estadoAnterior: null,
  estadoNuevo: 'disponible',
  ubicacion: 'Bodega',
  nota: 'Alta del equipo.',
  personal: 'Ana López',
  creadoEn: '2026-12-01T15:00:00.000Z',
}

const aMantenimiento: EntradaHistorial = {
  id: 2,
  estadoAnterior: 'disponible',
  estadoNuevo: 'en_mantenimiento',
  ubicacion: 'Taller',
  nota: null,
  personal: 'Luis Mejía',
  creadoEn: '2026-12-03T20:30:00.000Z',
}

const aObra: EntradaHistorial = {
  id: 3,
  estadoAnterior: 'en_mantenimiento',
  estadoNuevo: 'en_mantenimiento',
  ubicacion: 'Residencial Los Pinos',
  nota: 'Reparación en la obra.',
  personal: 'Ana López',
  creadoEn: '2026-12-04T14:00:00.000Z',
}

/** Celdas de cada fila del historial, sin la de los encabezados. */
function filasDelHistorial() {
  const tabla = screen.getByRole('table', { name: 'Historial de estado' })
  return within(tabla)
    .getAllByRole('row')
    .slice(1)
    .map((fila) =>
      within(fila)
        .getAllByRole('cell')
        .map((celda) => celda.textContent?.replace(/\s+/g, ' ')),
    )
}

function detalleCon(historial = paginaDeHistorial([aMantenimiento, alta])) {
  return {
    'GET /api/equipos/6': { status: 200, body: compactadora },
    'GET /api/equipos/6/historial': historial,
  }
}

describe('Historial de estado en el detalle del equipo', () => {
  it('SEG-07: la tabla del historial se desplaza con el teclado y su región no repite el nombre de la sección', async () => {
    renderEquiposRoute('/equipos/6', detalleCon())

    await screen.findByRole('heading', { level: 2, name: 'Historial de estado' })
    expect(screen.getAllByRole('region', { name: 'Historial de estado' })).toHaveLength(1)
    expect(screen.getByRole('region', { name: 'Tabla del historial de estado' })).toHaveAttribute(
      'tabindex',
      '0',
    )
  })

  it('SEG-01: muestra cada cambio del más reciente al más antiguo, con su responsable', async () => {
    renderEquiposRoute('/equipos/6', detalleCon())

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Historial de estado' }),
    ).toBeInTheDocument()
    const encabezados = within(screen.getByRole('table', { name: 'Historial de estado' }))
      .getAllByRole('columnheader')
      .map(({ textContent }) => textContent)
    expect(encabezados).toEqual([
      'Fecha',
      'Estado anterior',
      'Estado nuevo',
      'Ubicación',
      'Nota',
      'Responsable',
    ])
    expect(filasDelHistorial()).toEqual([
      ['3 dic 2026, 2:30 p. m.', 'Disponible', 'En mantenimiento', 'Taller', '—', 'Luis Mejía'],
      ['1 dic 2026, 9:00 a. m.', '—', 'Disponible', 'Bodega', 'Alta del equipo.', 'Ana López'],
    ])
  })

  it('SEG-02: pagina el historial con la página en la URL', async () => {
    const { user, fetchSpy } = renderEquiposRoute('/equipos/6', {
      'GET /api/equipos/6': { status: 200, body: compactadora },
      'GET /api/equipos/6/historial': paginaDeHistorial([aMantenimiento], { total: 25 }),
      'GET /api/equipos/6/historial?pagina=2': paginaDeHistorial([alta], {
        pagina: 2,
        total: 25,
      }),
    })

    expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Siguiente' }))

    expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument()
    expect(filasDelHistorial()).toEqual([
      ['1 dic 2026, 9:00 a. m.', '—', 'Disponible', 'Bodega', 'Alta del equipo.', 'Ana López'],
    ])
    expect(requestsTo(fetchSpy, '/api/equipos/6/historial?pagina=2')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Anterior' })).toHaveAttribute('href', '/equipos/6')
  })

  it('SEG-03: sin cambios registrados lo indica', async () => {
    renderEquiposRoute('/equipos/6', detalleCon(paginaDeHistorial([])))

    expect(await screen.findByText('Aún no hay cambios registrados.')).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Historial de estado' })).not.toBeInTheDocument()
  })
})

describe('Actualizar la ubicación declarada', () => {
  it('SEG-04: exige la ubicación sin llamar a la API', async () => {
    const { user, fetchSpy } = renderEquiposRoute('/equipos/6', detalleCon())

    await user.click(await screen.findByRole('button', { name: 'Actualizar ubicación' }))

    const ubicacion = screen.getByLabelText('Nueva ubicación')
    expect(ubicacion).toHaveAccessibleDescription('Por favor, ingrese la ubicación del equipo.')
    expect(ubicacion).toHaveAttribute('aria-invalid', 'true')
    expect(ubicacion).toHaveFocus()
    expect(bodiesSentTo(fetchSpy, 'PUT', '/api/equipos/6/ubicacion')).toEqual([])
  })

  it('SEG-05: guarda la ubicación con su nota, avisa y muestra el historial actualizado', async () => {
    const { user, fetchSpy } = renderEquiposRoute('/equipos/6', {
      'GET /api/equipos/6': [
        { status: 200, body: compactadora },
        {
          status: 200,
          body: { ...compactadora, ubicacionDeclarada: 'Residencial Los Pinos' },
        },
      ],
      'GET /api/equipos/6/historial': [
        paginaDeHistorial([aMantenimiento, alta]),
        paginaDeHistorial([aObra, aMantenimiento, alta]),
      ],
      'PUT /api/equipos/6/ubicacion': { status: 200, body: aObra },
    })

    await user.type(await screen.findByLabelText('Nueva ubicación'), ' Residencial Los Pinos ')
    await user.type(screen.getByLabelText('Nota (opcional)'), 'Reparación en la obra.')
    await user.click(screen.getByRole('button', { name: 'Actualizar ubicación' }))

    expect(await screen.findByText('Ubicación actualizada.')).toHaveAttribute('role', 'status')
    expect(bodiesSentTo(fetchSpy, 'PUT', '/api/equipos/6/ubicacion')).toEqual([
      { ubicacion: 'Residencial Los Pinos', nota: 'Reparación en la obra.' },
    ])
    await waitFor(() => expect(filasDelHistorial()).toHaveLength(3))
    expect(filasDelHistorial()[0]).toEqual([
      '4 dic 2026, 8:00 a. m.',
      'En mantenimiento',
      'En mantenimiento',
      'Residencial Los Pinos',
      'Reparación en la obra.',
      'Ana López',
    ])
    expect(screen.getByLabelText('Nueva ubicación')).toHaveValue('')
    expect(screen.getByLabelText('Nota (opcional)')).toHaveValue('')
  })

  it('SEG-06: muestra junto al campo el error que devuelve la API', async () => {
    const { user } = renderEquiposRoute('/equipos/6', {
      ...detalleCon(),
      'PUT /api/equipos/6/ubicacion': {
        status: 400,
        body: {
          error: {
            codigo: 'VALIDACION',
            mensaje: 'Revise los campos marcados.',
            campos: { ubicacion: 'La ubicación debe tener como máximo 200 caracteres.' },
          },
        },
      },
    })

    await user.type(await screen.findByLabelText('Nueva ubicación'), 'Taller')
    await user.click(screen.getByRole('button', { name: 'Actualizar ubicación' }))

    const ubicacion = screen.getByLabelText('Nueva ubicación')
    await waitFor(() =>
      expect(ubicacion).toHaveAccessibleDescription(
        'La ubicación debe tener como máximo 200 caracteres.',
      ),
    )
    expect(ubicacion).toHaveFocus()
    expect(screen.getByRole('alert')).toHaveTextContent('Revise los campos marcados.')
  })

  it('SEG-06: sin conexión muestra el aviso y conserva lo escrito', async () => {
    const { user } = renderEquiposRoute('/equipos/6', {
      ...detalleCon(),
      'PUT /api/equipos/6/ubicacion': 'offline',
    })

    await user.type(await screen.findByLabelText('Nueva ubicación'), 'Taller')
    await user.click(screen.getByRole('button', { name: 'Actualizar ubicación' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor.',
    )
    expect(screen.getByLabelText('Nueva ubicación')).toHaveValue('Taller')
  })
})
