import { describe, expect, it } from 'vitest'
import indexHtml from '../index.html?raw'
import robots from '../public/robots.txt?raw'
import verificacion from '../public/verificacion.txt?raw'

const siteUrl = 'https://equitrak-xi.vercel.app'

/** El index.html tal como lo sirve Vercel: el HTML inicial, sin ejecutar JavaScript. */
const { head } = new DOMParser().parseFromString(indexHtml, 'text/html')

function metaContent(attribute: 'name' | 'property', value: string): string | null {
  return head.querySelector(`meta[${attribute}="${value}"]`)?.getAttribute('content') ?? null
}

describe('index.html', () => {
  it('publica el código de verificación en una meta tag', () => {
    expect(head.innerHTML).toContain('LEARN-CAP-1F38DAFE')
    expect(metaContent('name', 'verificacion')).toBe('LEARN-CAP-1F38DAFE')
  })

  it('describe el sitio con Open Graph y URLs absolutas de producción', () => {
    expect(metaContent('property', 'og:type')).toBe('website')
    expect(metaContent('property', 'og:title')).toMatch(/Equitrak/)
    expect(metaContent('property', 'og:description')).toMatch(/alquiler/)
    expect(metaContent('property', 'og:url')).toBe(`${siteUrl}/`)
    expect(metaContent('property', 'og:image')).toBe(`${siteUrl}/og-image.jpg`)
    expect(metaContent('property', 'og:image:width')).toBe('1200')
    expect(metaContent('property', 'og:image:height')).toBe('630')
    expect(metaContent('property', 'og:image:alt')).toBeTruthy()
  })

  it('declara una tarjeta grande de Twitter con la misma imagen', () => {
    expect(metaContent('name', 'twitter:card')).toBe('summary_large_image')
    expect(metaContent('name', 'twitter:title')).toBe(metaContent('property', 'og:title'))
    expect(metaContent('name', 'twitter:image')).toBe(`${siteUrl}/og-image.jpg`)
  })
})

describe('archivos de texto públicos', () => {
  it('publica el código de verificación en /verificacion.txt', () => {
    expect(verificacion.trim()).toBe('LEARN-CAP-1F38DAFE')
  })

  it('permite rastrear el sitio salvo /api/ en robots.txt', () => {
    const lines = robots.split('\n').map((line) => line.trim())

    expect(lines).toContain('User-agent: *')
    expect(lines).toContain('Allow: /')
    expect(lines).toContain('Disallow: /api/')
  })
})
