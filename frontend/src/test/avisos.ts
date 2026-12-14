// Ayudante de las pruebas que confirman una acción con un aviso del layout.
import { screen, waitFor } from '@testing-library/react'
import { expect } from 'vitest'

/** La región de los avisos emergentes del layout. */
export function regionDeAvisos(): HTMLElement {
  return screen.getByRole('status', { name: 'Avisos' })
}

/**
 * Espera a que el layout muestre el aviso con ese texto y devuelve su región.
 * Comprueba también que la vista no repite el mensaje en otra región viva: el
 * lector de pantalla lo anunciaría dos veces.
 */
export async function esperarAviso(mensaje: string): Promise<HTMLElement> {
  await waitFor(() => expect(regionDeAvisos()).toHaveTextContent(mensaje))
  expect(screen.getAllByText(mensaje)).toHaveLength(1)
  return regionDeAvisos()
}
