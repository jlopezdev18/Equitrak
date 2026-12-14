import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { simularAnchoDePantalla } from '../../test/pantalla.ts'
import { usePantallaEstrecha } from './usePantallaEstrecha.ts'

function Vista() {
  return <p>{usePantallaEstrecha() ? 'Tarjetas' : 'Tabla'}</p>
}

describe('usePantallaEstrecha', () => {
  it('sin matchMedia, como en el servidor, supone una pantalla ancha', () => {
    render(<Vista />)

    expect(screen.getByText('Tabla')).toBeInTheDocument()
  })

  it('sigue el ancho de la pantalla, también cuando cambia', () => {
    const pantalla = simularAnchoDePantalla(375)
    render(<Vista />)

    expect(screen.getByText('Tarjetas')).toBeInTheDocument()
    act(() => pantalla.cambiarA(1440))
    expect(screen.getByText('Tabla')).toBeInTheDocument()
  })
})
