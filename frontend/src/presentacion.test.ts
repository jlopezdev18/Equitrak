import { describe, expect, it } from 'vitest'
import presentacionHtml from '../public/presentacion.html?raw'

const siteUrl = 'https://equitrak-xi.vercel.app'
const repoUrl = 'https://github.com/jlopezdev18/Equitrak'

/** La presentación tal como la sirve Vercel en /presentacion.html. */
const documento = new DOMParser().parseFromString(presentacionHtml, 'text/html')

function palabras(texto: string): number {
  return texto.split(/\s+/).filter((palabra) => /\p{L}/u.test(palabra)).length
}

describe('presentacion.html', () => {
  it('es responsive gracias a la meta viewport', () => {
    expect(documento.querySelector('meta[name="viewport"]')?.getAttribute('content')).toContain(
      'width=device-width',
    )
  })

  it.each([
    ['problema', 'Problema'],
    ['solucion', 'Solución'],
    ['funcionalidades', 'Funcionalidades'],
    ['arquitectura', 'Arquitectura'],
    ['tecnologias', 'Tecnologías'],
    ['manual', 'Manual de uso'],
    ['cliente', 'Cliente'],
    ['autor', 'Autor'],
  ])('tiene la sección %s con su encabezado', (id, encabezado) => {
    const seccion = documento.querySelector(`section#${id}`)

    expect(seccion?.querySelector('h2')?.textContent).toContain(encabezado)
  })

  it('no carga CSS, JavaScript ni imágenes de otros sitios', () => {
    const recursos = [
      ...documento.querySelectorAll('link[rel="stylesheet"], script[src], img, source, iframe'),
    ]
    const externos = recursos.filter((recurso) => {
      const origen = recurso.getAttribute('href') ?? recurso.getAttribute('src') ?? ''
      return !origen.startsWith('data:')
    })

    expect(externos).toEqual([])
    expect(presentacionHtml).not.toMatch(/@import|url\(\s*['"]?https?:/)
  })

  it('incluye al menos tres visuales embebidos', () => {
    const visuales = documento.querySelectorAll('svg[role="img"], img[src^="data:"]')

    expect(visuales.length).toBeGreaterThanOrEqual(3)
  })

  it('tiene al menos 700 palabras de contenido', () => {
    expect(palabras(documento.body.textContent ?? '')).toBeGreaterThanOrEqual(700)
  })

  it('enlaza el producto en vivo y el repositorio', () => {
    const enlaces = [...documento.querySelectorAll('a')].map((a) => a.getAttribute('href'))

    expect(enlaces).toContain(siteUrl)
    expect(enlaces).toContain(repoUrl)
  })

  it('muestra el código de verificación', () => {
    expect(documento.body.textContent).toContain('LEARN-CAP-1F38DAFE')
    expect(documento.querySelector('meta[name="verificacion"]')?.getAttribute('content')).toBe(
      'LEARN-CAP-1F38DAFE',
    )
  })
})
