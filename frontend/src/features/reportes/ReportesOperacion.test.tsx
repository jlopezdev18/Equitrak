import {
  hoyEnTegucigalpa,
  sumarDias,
  type ReporteIngresos,
  type ReporteMantenimiento,
  type ReporteVencidos,
} from '@equitrak/shared'
import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { requestsTo } from '../../test/api.ts'
import { simularTransicionesDeVista } from '../../test/viewTransition.ts'
import { filaDeTotales, filas, ok, renderReportes } from './testing.tsx'

const hoy = hoyEnTegucigalpa()
const mesActual = hoy.slice(0, 7)

/** El mes que queda `n` meses antes del actual, como `AAAA-MM`. */
function mesesAtras(n: number): string {
  const [anio, mes] = mesActual.split('-').map(Number)
  return new Date(Date.UTC(anio, mes - 1 - n, 1)).toISOString().slice(0, 7)
}

/** Sin consulta en la URL: los últimos 6 meses, el actual incluido. */
const ultimos6 = `desde=${mesesAtras(5)}&hasta=${mesActual}`

const cero = { facturas: 0, facturado: '0.00', isv: '0.00', cobrado: '0.00', saldo: '0.00' }

const ingresos: ReporteIngresos = {
  desde: '2026-10',
  hasta: '2026-11',
  meses: [
    { mes: '2026-10', ...cero },
    {
      mes: '2026-11',
      facturas: 2,
      facturado: '13800.00',
      isv: '1800.00',
      cobrado: '11500.00',
      saldo: '2300.00',
    },
  ],
  totales: {
    facturas: 2,
    facturado: '13800.00',
    isv: '1800.00',
    cobrado: '11500.00',
    saldo: '2300.00',
  },
}

const vencidos: ReporteVencidos = {
  hoy: '2026-12-08',
  datos: [
    {
      id: 11,
      alquilerId: 4,
      cliente: 'Constructora Lempira',
      telefono: '+50499990000',
      codigoInterno: 'EXC-001',
      equipo: 'Excavadora CAT 320',
      obra: 'Puente El Chile',
      fechaFin: '2026-12-03',
      diasDeAtraso: 5,
    },
    {
      id: 12,
      alquilerId: 7,
      cliente: 'Inversiones Ulúa',
      telefono: '+50488887777',
      codigoInterno: 'GEN-001',
      equipo: 'Generador 20 kVA',
      obra: 'Bodega San Pedro',
      fechaFin: '2026-12-07',
      diasDeAtraso: 1,
    },
  ],
}

const mantenimiento: ReporteMantenimiento = {
  desde: '2026-10',
  hasta: '2026-11',
  hoy: '2026-12-08',
  enMantenimiento: [
    {
      ordenId: 3,
      equipoId: 5,
      codigoInterno: 'EXC-001',
      equipo: 'Excavadora CAT 320',
      tipo: 'correctiva',
      fechaApertura: '2026-11-28',
      diasEnMantenimiento: 10,
    },
  ],
  costePorMes: [
    { mes: '2026-10', ordenes: 0, coste: '0.00' },
    { mes: '2026-11', ordenes: 2, coste: '2000.00' },
  ],
  costeTotal: '2000.00',
}

const ingresosUrl = '/api/reportes/ingresos?desde=2026-10&hasta=2026-11'
const mantenimientoUrl = '/api/reportes/mantenimiento?desde=2026-10&hasta=2026-11'

describe('Pestañas de reportes', () => {
  it('REP-11: cada reporte tiene su pestaña y la actual queda marcada', async () => {
    const { user, router } = renderReportes('/reportes/utilizacion', {
      [`GET /api/reportes/utilizacion?desde=${sumarDias(hoy, -29)}&hasta=${hoy}&agrupar=equipo`]:
        ok({ desde: sumarDias(hoy, -29), hasta: hoy, agrupar: 'equipo', datos: [] }),
      [`GET /api/reportes/ingresos?${ultimos6}`]: ok({ ...ingresos, meses: [] }),
    })

    const pestanas = await screen.findByRole('navigation', { name: 'Tipos de reporte' })
    expect(
      within(pestanas)
        .getAllByRole('link')
        .map(({ textContent }) => textContent),
    ).toEqual(['Utilización', 'Ingresos', 'Alquileres vencidos', 'Equipos en mantenimiento'])
    expect(within(pestanas).getByRole('link', { name: 'Utilización' })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await user.click(within(pestanas).getByRole('link', { name: 'Ingresos' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Reporte de ingresos' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/reportes/ingresos')
    expect(within(pestanas).getByRole('link', { name: 'Ingresos' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('REP-23: cambiar de pestaña lo hace con una transición de vista', async () => {
    const { user } = renderReportes('/reportes/utilizacion', {
      [`GET /api/reportes/utilizacion?desde=${sumarDias(hoy, -29)}&hasta=${hoy}&agrupar=equipo`]:
        ok({ desde: sumarDias(hoy, -29), hasta: hoy, agrupar: 'equipo', datos: [] }),
      [`GET /api/reportes/ingresos?${ultimos6}`]: ok({ ...ingresos, meses: [] }),
    })
    const ingresosLink = await screen.findByRole('link', { name: 'Ingresos' })
    const startViewTransition = simularTransicionesDeVista()

    await user.click(ingresosLink)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Reporte de ingresos' }),
    ).toBeInTheDocument()
    expect(startViewTransition).toHaveBeenCalled()
  })
})

describe('Reporte de ingresos', () => {
  it('REP-12: sin consulta muestra los últimos 6 meses', async () => {
    const { fetchSpy } = renderReportes('/reportes/ingresos', {
      [`GET /api/reportes/ingresos?${ultimos6}`]: ok(ingresos),
    })

    expect(await screen.findByLabelText('Desde')).toHaveValue(mesesAtras(5))
    expect(screen.getByLabelText('Hasta')).toHaveValue(mesActual)
    expect(requestsTo(fetchSpy, `/api/reportes/ingresos?${ultimos6}`)).toHaveLength(1)
  })

  it('REP-13: muestra los totales, el gráfico y la tabla por mes', async () => {
    renderReportes('/reportes/ingresos?desde=2026-10&hasta=2026-11', {
      [`GET ${ingresosUrl}`]: ok(ingresos),
    })

    expect(
      await screen.findByText('2 facturas vigentes, de octubre de 2026 a noviembre de 2026.'),
    ).toHaveAttribute('role', 'status')
    expect(screen.getByRole('list', { name: 'Totales del rango' })).toBeInTheDocument()
    expect(screen.getByRole('figure', { name: 'Facturado y cobrado por mes' })).toBeInTheDocument()
    expect(filas('Ingresos por mes')).toEqual([
      ['octubre de 2026', '0', 'L 0.00', 'L 0.00', 'L 0.00', 'L 0.00'],
      ['noviembre de 2026', '2', 'L 13,800.00', 'L 1,800.00', 'L 11,500.00', 'L 2,300.00'],
    ])
  })

  it('REP-26: las tarjetas de totales muestran lo facturado, lo cobrado con su avance, el ISV y el saldo', async () => {
    renderReportes('/reportes/ingresos?desde=2026-10&hasta=2026-11', {
      [`GET ${ingresosUrl}`]: ok(ingresos),
    })

    const totales = await screen.findByRole('list', { name: 'Totales del rango' })
    expect(
      within(totales)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent),
    ).toEqual([
      'FacturadoL 13,800.00Incluye ISV',
      'CobradoL 11,500.0083.3 % de lo facturado',
      'ISVL 1,800.00',
      'Saldo pendienteL 2,300.00Ver facturas con saldo pendiente',
    ])
    expect(
      within(totales).getByRole('link', { name: 'Ver facturas con saldo pendiente' }),
    ).toHaveAttribute('href', '/facturas?pago=pendiente')
  })

  it('REP-27: el gráfico de dos series tiene nombre y remite a la tabla, sin repetir los datos', async () => {
    renderReportes('/reportes/ingresos?desde=2026-10&hasta=2026-11', {
      [`GET ${ingresosUrl}`]: ok(ingresos),
    })

    const grafico = await screen.findByRole('figure', { name: 'Facturado y cobrado por mes' })
    expect(grafico).toHaveAccessibleDescription(
      'Gráfico de columnas de Facturado y Cobrado. Las cifras están en la tabla.',
    )
    expect(within(grafico).queryAllByRole('listitem')).toEqual([])
    expect(
      within(grafico).getByTitle('noviembre de 2026: facturado L 13,800.00, cobrado L 11,500.00'),
    ).toBeInTheDocument()
  })

  it('REP-28: la fila de totales coincide con los totales del rango y se queda al final al ordenar', async () => {
    const { user } = renderReportes('/reportes/ingresos?desde=2026-10&hasta=2026-11', {
      [`GET ${ingresosUrl}`]: ok(ingresos),
    })

    await screen.findByRole('table', { name: 'Ingresos por mes' })
    const total = ['Total', '2', 'L 13,800.00', 'L 1,800.00', 'L 11,500.00', 'L 2,300.00']
    expect(filaDeTotales('Ingresos por mes')).toEqual(total)

    await user.click(screen.getByRole('button', { name: /^Facturado/ }))

    expect(filas('Ingresos por mes').map(([mes]) => mes)).toEqual([
      'noviembre de 2026',
      'octubre de 2026',
    ])
    expect(filaDeTotales('Ingresos por mes')).toEqual(total)
  })

  it('REP-14: consulta otro rango de meses y lo deja en la URL', async () => {
    const { user, router, fetchSpy } = renderReportes('/reportes/ingresos', {
      [`GET /api/reportes/ingresos?${ultimos6}`]: ok(ingresos),
      [`GET ${ingresosUrl}`]: ok(ingresos),
    })

    const desde = await screen.findByLabelText('Desde')
    await user.clear(desde)
    await user.type(desde, '2026-10')
    await user.clear(screen.getByLabelText('Hasta'))
    await user.type(screen.getByLabelText('Hasta'), '2026-11')
    await user.click(screen.getByRole('button', { name: 'Consultar' }))

    await screen.findByText(/de octubre de 2026 a noviembre de 2026/)
    expect(router.state.location.search).toBe('?desde=2026-10&hasta=2026-11')
    expect(requestsTo(fetchSpy, ingresosUrl)).toHaveLength(1)
  })

  it('REP-15: un mes de fin anterior al de inicio muestra el error junto a Hasta', async () => {
    const { user } = renderReportes('/reportes/ingresos?desde=2026-10&hasta=2026-11', {
      [`GET ${ingresosUrl}`]: ok(ingresos),
    })

    const hasta = await screen.findByLabelText('Hasta')
    await user.clear(hasta)
    await user.type(hasta, '2026-09')
    await user.click(screen.getByRole('button', { name: 'Consultar' }))

    expect(hasta).toHaveAccessibleDescription('El mes de fin no puede ser anterior al de inicio.')
    expect(hasta).toHaveFocus()
  })

  it('REP-16: sin facturas en el rango lo indica, sin tabla ni gráfico', async () => {
    renderReportes('/reportes/ingresos?desde=2026-10&hasta=2026-11', {
      [`GET ${ingresosUrl}`]: ok({
        ...ingresos,
        meses: [
          { mes: '2026-10', ...cero },
          { mes: '2026-11', ...cero },
        ],
        totales: cero,
      }),
    })

    expect(
      await screen.findByText('No hay facturas vigentes emitidas en este rango.'),
    ).toHaveAttribute('role', 'status')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('figure')).not.toBeInTheDocument()
  })
})

describe('Reporte de alquileres vencidos', () => {
  it('REP-17: lista cada línea vencida con el cliente, su teléfono y los días de atraso', async () => {
    renderReportes('/reportes/vencidos', { 'GET /api/reportes/vencidos': ok(vencidos) })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alquileres vencidos' }),
    ).toBeInTheDocument()
    expect(screen.getByText('2 líneas vencidas al 8 dic 2026.')).toHaveAttribute('role', 'status')
    expect(filas('Líneas vencidas')).toEqual([
      [
        'Constructora Lempira',
        '+504 9999-0000',
        'EXC-001 · Excavadora CAT 320',
        'Puente El Chile',
        '3 dic 2026',
        '5',
      ],
      [
        'Inversiones Ulúa',
        '+504 8888-7777',
        'GEN-001 · Generador 20 kVA',
        'Bodega San Pedro',
        '7 dic 2026',
        '1',
      ],
    ])
    expect(screen.getByRole('link', { name: 'Constructora Lempira' })).toHaveAttribute(
      'href',
      '/alquileres/4',
    )
  })

  it('REP-18: sin vencidos lo indica, sin tabla', async () => {
    renderReportes('/reportes/vencidos', {
      'GET /api/reportes/vencidos': ok({ ...vencidos, datos: [] }),
    })

    expect(await screen.findByText('No hay alquileres vencidos.')).toHaveAttribute('role', 'status')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})

describe('Reporte de mantenimiento', () => {
  it('REP-19: muestra los equipos en mantenimiento y el coste por mes', async () => {
    renderReportes('/reportes/mantenimiento?desde=2026-10&hasta=2026-11', {
      [`GET ${mantenimientoUrl}`]: ok(mantenimiento),
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Reporte de mantenimiento' }),
    ).toBeInTheDocument()
    expect(screen.getByText('1 equipo con una orden abierta.')).toBeInTheDocument()
    expect(filas('Equipos en mantenimiento')).toEqual([
      ['EXC-001', 'Excavadora CAT 320', 'Orden 3', 'Correctiva', '28 nov 2026', '10'],
    ])
    expect(screen.getByRole('link', { name: 'Orden 3' })).toHaveAttribute(
      'href',
      '/mantenimiento/3',
    )
    expect(
      screen.getByText(
        '2 órdenes cerradas de octubre de 2026 a noviembre de 2026, con un coste de L 2,000.00.',
      ),
    ).toHaveAttribute('role', 'status')
    expect(screen.getByRole('figure', { name: 'Coste por mes' })).toBeInTheDocument()
    expect(filas('Coste por mes')).toEqual([
      ['octubre de 2026', '0', 'L 0.00'],
      ['noviembre de 2026', '2', 'L 2,000.00'],
    ])
  })

  it('REP-20: sin equipos en el taller ni órdenes cerradas lo indica', async () => {
    renderReportes('/reportes/mantenimiento?desde=2026-10&hasta=2026-11', {
      [`GET ${mantenimientoUrl}`]: ok({
        ...mantenimiento,
        enMantenimiento: [],
        costePorMes: [
          { mes: '2026-10', ordenes: 0, coste: '0.00' },
          { mes: '2026-11', ordenes: 0, coste: '0.00' },
        ],
        costeTotal: '0.00',
      }),
    })

    expect(await screen.findByText('No hay equipos en mantenimiento.')).toBeInTheDocument()
    expect(screen.getByText('No se cerraron órdenes en este rango.')).toHaveAttribute(
      'role',
      'status',
    )
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('figure')).not.toBeInTheDocument()
  })

  it('REP-21: si la API falla, avisa sin perder las pestañas y reintenta el mismo reporte', async () => {
    renderReportes('/reportes/mantenimiento?desde=2026-10&hasta=2026-11', {
      [`GET ${mantenimientoUrl}`]: { status: 500, body: {} },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'No se pudo cargar el reporte' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Tipos de reporte' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a intentarlo' })).toHaveAttribute(
      'href',
      '/reportes/mantenimiento?desde=2026-10&hasta=2026-11',
    )
  })
})
