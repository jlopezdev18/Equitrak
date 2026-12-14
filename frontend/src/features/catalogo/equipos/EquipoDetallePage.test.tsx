import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { account, noSession } from '../../../test/api.ts'
import { compactadora, equipo, ordenesDelEquipoUrl, renderEquiposRoute } from './testing.tsx'

/** Pares término-definición de la cabecera de resumen: el estado y los datos clave. */
function details() {
  const cabecera = screen.getByRole('heading', { level: 1 }).closest('header')
  if (!cabecera) throw new Error('No hay cabecera de resumen.')
  return within(cabecera)
    .getAllByRole('term')
    .map((term) => [term.textContent, term.nextElementSibling?.textContent])
}

describe('Detalle del equipo', () => {
  it('EQU-13: resume el equipo en su cabecera: estado, código, fecha de alta y datos clave', async () => {
    renderEquiposRoute('/equipos/6', { 'GET /api/equipos/6': { status: 200, body: compactadora } })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Rodo compactador BW 120' }),
    ).toBeInTheDocument()
    expect(details()).toEqual([
      ['Estado', 'En mantenimiento'],
      ['Categoría', 'Compactadoras'],
      ['Número de serie', 'BW120-77'],
      ['Tarifa diaria', 'L 1,800.50'],
      ['Ubicación declarada', 'Taller'],
    ])
    expect(screen.getByText('COM-001 · Registrado el 01 de diciembre de 2026')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Editar' })).toHaveAttribute(
      'href',
      '/equipos/6/editar',
    )
    const migas = screen.getByRole('navigation', { name: 'Migas de pan' })
    expect(within(migas).getByRole('link', { name: 'Equipos' })).toHaveAttribute('href', '/equipos')
    expect(within(migas).getByText('Rodo compactador BW 120')).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('DIS-03: un equipo disponible con una reserva futura se muestra «Reservado»', async () => {
    renderEquiposRoute('/equipos/5', {
      'GET /api/equipos/5': { status: 200, body: { ...equipo, estadoMostrado: 'reservado' } },
    })

    await screen.findByRole('heading', { level: 1, name: 'Excavadora CAT 320' })
    expect(details()).toContainEqual(['Estado', 'Reservado'])
  })

  it('EQU-14: un equipo que no existe muestra un aviso dentro del layout', async () => {
    const noEncontrado = {
      status: 404,
      body: { error: { codigo: 'NO_ENCONTRADO', mensaje: 'El equipo no existe.' } },
    }
    renderEquiposRoute('/equipos/999', {
      'GET /api/equipos/999': noEncontrado,
      'GET /api/equipos/999/historial': noEncontrado,
      [`GET ${ordenesDelEquipoUrl(999)}`]: {
        status: 200,
        body: { datos: [], pagina: 1, limite: 100, total: 0 },
      },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Equipo no encontrado' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a equipos' })).toBeInTheDocument()
  })

  it('EQU-14: con la sesión caducada lleva al login', async () => {
    const { router } = renderEquiposRoute('/equipos/5/editar', {
      'GET /api/auth/yo': [{ status: 200, body: account }, noSession],
      'GET /api/equipos/5': noSession,
    })

    expect(await screen.findByRole('form', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })
})
