import { render, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import indexHtml from '../../../index.html?raw'
import { routes } from '../../routes.tsx'
import { notFoundHtml } from './notFoundHtml.ts'

/** El 404.html tal como lo recibe quien lo pide sin ejecutar JavaScript. */
const page = new DOMParser().parseFromString(notFoundHtml(indexHtml), 'text/html')

/** Monta el <body> del 404.html en el documento de la prueba, sin ejecutar sus scripts. */
function renderStaticBody() {
  const { container } = render(<div dangerouslySetInnerHTML={{ __html: page.body.innerHTML }} />)
  return within(container).getByRole('main')
}

/** Cada hijo de <main> con su etiqueta, clase, texto y enlace, sin el espaciado del HTML. */
function describeChildren(main: HTMLElement) {
  return [...main.children].map((child) => ({
    tag: child.tagName.toLowerCase(),
    className: child.getAttribute('class'),
    text: (child.textContent ?? '').replace(/\s+/g, ' ').trim(),
    href: child.getAttribute('href'),
  }))
}

describe('notFoundHtml', () => {
  it('muestra «Página no encontrada» en el HTML inicial, sin JavaScript', () => {
    const main = renderStaticBody()

    expect(page.title).toBe('Página no encontrada — Equitrak')
    expect(
      within(main).getByRole('heading', { level: 1, name: 'Página no encontrada' }),
    ).toBeInTheDocument()
    expect(within(main).getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute(
      'href',
      '/',
    )
  })

  it('pide a los buscadores que no la indexen', () => {
    expect(page.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex')
  })

  it('conserva el resto de index.html para que React tome la página al cargar', () => {
    expect(page.querySelector('#root > main')).not.toBeNull()
    expect(page.querySelector('script[type="module"]')?.getAttribute('src')).toBe('/src/main.tsx')
    expect(page.head.querySelector('link[rel="manifest"]')).not.toBeNull()
  })

  it('tiene el mismo contenido que la página de React', async () => {
    const staticMain = renderStaticBody()
    const { container } = render(
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/no-existe'] })} />,
    )
    const reactMain = await within(container).findByRole('main')

    expect(staticMain.className).toBe(reactMain.className)
    expect(describeChildren(staticMain)).toEqual(describeChildren(reactMain))
  })

  it('falla si index.html no tiene el contenedor de React', () => {
    expect(() => notFoundHtml('<html><body></body></html>')).toThrow(/id="root"/)
  })
})
