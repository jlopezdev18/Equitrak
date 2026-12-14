import { render, screen, within } from '@testing-library/react'
import type { FormEvent } from 'react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, useSearchParams } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it, vi } from 'vitest'
import BarraDeFiltros, { type FiltroActivo } from './BarraDeFiltros.tsx'
import Button from './Button.tsx'

const etiquetas: Record<string, string> = {
  busqueda: 'Búsqueda: EXC',
  estado: 'Estado: Disponible',
}

/** Una lista con los filtros de la URL como chips, y una pestaña que no es un filtro. */
function Lista({ onSubmit }: { onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const [searchParams] = useSearchParams()
  const activos: FiltroActivo[] = Object.keys(etiquetas)
    .filter((param) => searchParams.has(param))
    .map((param) => ({ param, etiqueta: etiquetas[param] ?? param }))
  return (
    <BarraDeFiltros aria-label="Filtrar equipos" activos={activos} onSubmit={onSubmit}>
      <label>
        Buscar <input type="search" />
      </label>
      <Button type="submit">Buscar</Button>
    </BarraDeFiltros>
  )
}

/** Envía el formulario sin recargar la página. */
function enviar(event: FormEvent<HTMLFormElement>) {
  event.preventDefault()
}

function renderLista(path: string, onSubmit = vi.fn(enviar)) {
  const router = createMemoryRouter(
    [{ path: '/equipos', element: <Lista onSubmit={onSubmit} /> }],
    {
      initialEntries: [path],
    },
  )
  render(<RouterProvider router={router} />)
  return { user: userEvent.setup(), router }
}

describe('BarraDeFiltros', () => {
  it('es un formulario de búsqueda con sus campos', async () => {
    const onSubmit = vi.fn(enviar)
    const { user } = renderLista('/equipos', onSubmit)

    const barra = screen.getByRole('search', { name: 'Filtrar equipos' })
    await user.click(within(barra).getByRole('button', { name: 'Buscar' }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Filtros activos:')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Limpiar filtros' })).not.toBeInTheDocument()
  })

  it('muestra un chip por filtro activo', () => {
    renderLista('/equipos?busqueda=EXC&estado=disponible')

    const chips = screen.getByRole('list', { name: 'Filtros activos:' })
    expect(
      within(chips)
        .getAllByRole('link')
        .map((chip) => chip.textContent),
    ).toEqual(['Búsqueda: EXC', 'Estado: Disponible'])
  })

  it('quitar un chip quita ese filtro de la URL y vuelve a la primera página', async () => {
    const { user, router } = renderLista('/equipos?busqueda=EXC&estado=disponible&pagina=2&vista=x')

    await user.click(screen.getByRole('link', { name: 'Quitar filtro Estado: Disponible' }))

    expect(router.state.location.search).toBe('?busqueda=EXC&vista=x')
    expect(
      screen.queryByRole('link', { name: 'Quitar filtro Estado: Disponible' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Quitar filtro Búsqueda: EXC' })).toBeInTheDocument()
  })

  it('«Limpiar filtros» quita todos los filtros y conserva los demás parámetros', async () => {
    const { user, router } = renderLista('/equipos?busqueda=EXC&estado=disponible&pagina=2&vista=x')

    await user.click(screen.getByRole('link', { name: 'Limpiar filtros' }))

    expect(router.state.location.search).toBe('?vista=x')
    expect(screen.queryByRole('list', { name: 'Filtros activos:' })).not.toBeInTheDocument()
  })
})
