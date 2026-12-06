import { render, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { mockApi } from '../../test/api.ts'
import { routes } from '../../routes.tsx'
import { renderLogin } from './renderLogin.tsx'

/** Monta el HTML del login como lo recibe quien no ejecuta JavaScript. */
function renderStatic(html: string) {
  const { container } = render(<div dangerouslySetInnerHTML={{ __html: html }} />)
  return within(container)
}

/**
 * Copia sin los comentarios que React deja entre textos al renderizar en el
 * servidor y con los textos contiguos unidos, como `{prompt}{' '}`.
 */
function normalized(element: HTMLElement) {
  const copy = element.cloneNode(true) as HTMLElement
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_COMMENT)
  const comments: Node[] = []
  while (walker.nextNode()) comments.push(walker.currentNode)
  for (const comment of comments) comment.parentNode?.removeChild(comment)
  copy.normalize()
  return copy
}

describe('renderLogin', () => {
  it('escribe el formulario de inicio de sesión con su campo de contraseña', async () => {
    const page = renderStatic(await renderLogin())
    const form = page.getByRole('form', { name: 'Iniciar sesión' })

    expect(within(form).getByLabelText('Correo electrónico')).toHaveAttribute('type', 'email')
    expect(within(form).getByLabelText('Contraseña')).toHaveAttribute('type', 'password')
    expect(within(form).getByRole('button', { name: 'Iniciar sesión' })).toHaveAttribute(
      'type',
      'submit',
    )
  })

  it('deja el título a index.html, que ya es «Iniciar sesión — Equitrak»', async () => {
    expect(await renderLogin()).not.toContain('<title>')
  })

  it('tiene el mismo contenido que la página de React en /login', async () => {
    const staticMain = renderStatic(await renderLogin()).getByRole('main')
    mockApi({})
    const { container } = render(
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/login'] })} />,
    )
    const reactMain = await within(container).findByRole('main')

    // isEqualNode compara etiquetas, atributos y textos sin depender del orden de los atributos.
    expect(normalized(staticMain).isEqualNode(normalized(reactMain))).toBe(true)
  })
})
