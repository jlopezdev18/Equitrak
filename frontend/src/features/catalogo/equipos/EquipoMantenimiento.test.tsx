import type { OrdenMantenimiento } from '@equitrak/shared'
import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { compactadora, equipo, ordenesDelEquipoUrl, renderEquiposRoute } from './testing.tsx'

const abierta: OrdenMantenimiento = {
  id: 3,
  equipoId: 6,
  codigoInterno: 'COM-001',
  equipo: 'Rodo compactador BW 120',
  tipo: 'correctiva',
  descripcion: 'Cambio de mangueras hidráulicas',
  estado: 'abierta',
  costo: null,
  fechaApertura: '2026-12-07',
  fechaCierre: null,
  abiertaPor: 'Ana López',
  cerradaPor: null,
}

const cerrada: OrdenMantenimiento = {
  ...abierta,
  id: 1,
  tipo: 'preventiva',
  descripcion: 'Cambio de aceite',
  estado: 'cerrada',
  costo: '1800.5',
  fechaApertura: '2026-11-02',
  fechaCierre: '2026-11-04',
  cerradaPor: 'Luis Mejía',
}

function ordenes(datos: OrdenMantenimiento[]) {
  return { status: 200, body: { datos, pagina: 1, limite: 100, total: datos.length } }
}

/** Texto de cada orden de la lista compacta, en orden. */
function filas() {
  return within(screen.getByRole('list', { name: 'Órdenes de mantenimiento' }))
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent)
}

describe('Órdenes de mantenimiento en el detalle del equipo', () => {
  it('MAN-23: las órdenes son una lista compacta con el nombre de su sección', async () => {
    renderEquiposRoute('/equipos/6', {
      'GET /api/equipos/6': { status: 200, body: compactadora },
      [`GET ${ordenesDelEquipoUrl(6)}`]: ordenes([abierta, cerrada]),
    })

    await screen.findByRole('heading', { level: 2, name: 'Órdenes de mantenimiento' })
    expect(screen.getAllByRole('region', { name: 'Órdenes de mantenimiento' })).toHaveLength(1)
    expect(screen.getByRole('list', { name: 'Órdenes de mantenimiento' })).toBeInTheDocument()
  })

  it('MAN-18: lista las órdenes del equipo con su estado, sus fechas y su coste en lempiras', async () => {
    renderEquiposRoute('/equipos/6', {
      'GET /api/equipos/6': { status: 200, body: compactadora },
      [`GET ${ordenesDelEquipoUrl(6)}`]: ordenes([abierta, cerrada]),
    })

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Órdenes de mantenimiento' }),
    ).toBeInTheDocument()
    expect(filas()).toEqual([
      'Orden n.º 3Correctiva · Cambio de mangueras hidráulicasAbierta el 7 dic 2026Abierta',
      'Orden n.º 1Preventiva · Cambio de aceiteDel 2 nov 2026 al 4 nov 2026CerradaCoste: L 1,800.50',
    ])
    expect(screen.getByRole('link', { name: 'Orden n.º 3' })).toHaveAttribute(
      'href',
      '/mantenimiento/3',
    )
    // Ya tiene una orden abierta: no se puede abrir otra.
    expect(
      screen.queryByRole('link', { name: 'Abrir orden de mantenimiento' }),
    ).not.toBeInTheDocument()
  })

  it('MAN-19: un equipo disponible sin órdenes lo indica y ofrece abrir una con él elegido', async () => {
    renderEquiposRoute('/equipos/5', { 'GET /api/equipos/5': { status: 200, body: equipo } })

    expect(
      await screen.findByText('Este equipo no tiene órdenes de mantenimiento.'),
    ).toBeInTheDocument()
    const cabecera = screen.getByRole('heading', { level: 1 }).closest('header')
    if (!cabecera) throw new Error('No hay cabecera de resumen.')
    expect(
      within(cabecera).getByRole('link', { name: 'Abrir orden de mantenimiento' }),
    ).toHaveAttribute('href', '/mantenimiento/nueva?equipo=5')
  })

  it('MAN-20: un equipo en mantenimiento sin orden abierta, como uno devuelto con daños, también la ofrece', async () => {
    renderEquiposRoute('/equipos/6', {
      'GET /api/equipos/6': { status: 200, body: compactadora },
      [`GET ${ordenesDelEquipoUrl(6)}`]: ordenes([cerrada]),
    })

    expect(
      await screen.findByRole('link', { name: 'Abrir orden de mantenimiento' }),
    ).toHaveAttribute('href', '/mantenimiento/nueva?equipo=6')
  })

  it.each(['alquilado', 'fuera_de_servicio'] as const)(
    'MAN-21: un equipo %s no ofrece abrir una orden',
    async (estado) => {
      renderEquiposRoute('/equipos/5', {
        'GET /api/equipos/5': {
          status: 200,
          body: { ...equipo, estadoFisico: estado, estadoMostrado: estado },
        },
      })

      await screen.findByText('Este equipo no tiene órdenes de mantenimiento.')
      expect(
        screen.queryByRole('link', { name: 'Abrir orden de mantenimiento' }),
      ).not.toBeInTheDocument()
    },
  )
})
