import { describe, expect, it } from 'vitest'
import indexHtml from '../index.html?raw'
import manifestJson from '../public/manifest.webmanifest?raw'

interface ManifestIcon {
  src: string
  sizes: string
  type: string
  purpose?: string
}

const { head } = new DOMParser().parseFromString(indexHtml, 'text/html')
const manifest = JSON.parse(manifestJson) as Record<string, unknown> & { icons: ManifestIcon[] }

/** Los PNG de public/ como data URL, para leer sus dimensiones sin red. */
const pngs = import.meta.glob<string>('../public/*.png', {
  query: '?inline',
  import: 'default',
  eager: true,
})

/** Ancho y alto de un PNG, que están en su cabecera IHDR (bytes 16 a 23). */
function pngSize(src: string): string {
  const dataUrl = pngs[`../public${src}`]
  if (!dataUrl) throw new Error(`No existe frontend/public${src}`)
  const bytes = Uint8Array.from(atob(dataUrl.split(',')[1] ?? ''), (char) => char.charCodeAt(0))
  const view = new DataView(bytes.buffer)
  return `${view.getUint32(16)}x${view.getUint32(20)}`
}

describe('manifest de la PWA', () => {
  it('está enlazado desde index.html junto al color del tema', () => {
    expect(head.querySelector('link[rel="manifest"]')?.getAttribute('href')).toBe(
      '/manifest.webmanifest',
    )
    expect(head.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      manifest.theme_color,
    )
  })

  it('declara los datos para instalar la app', () => {
    expect(manifest).toMatchObject({
      name: 'Equitrak',
      short_name: 'Equitrak',
      lang: 'es',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      theme_color: '#0f5c5c',
      background_color: '#fbf8f4',
    })
    expect(manifest.description).toEqual(expect.any(String))
  })

  it('trae íconos PNG de 192 y 512 px, uno de ellos maskable, con su tamaño real', () => {
    const declared = manifest.icons.map(({ sizes, purpose = 'any' }) => `${sizes} ${purpose}`)

    expect(declared).toEqual(
      expect.arrayContaining(['192x192 any', '512x512 any', '512x512 maskable']),
    )
    for (const icon of manifest.icons) {
      expect(icon.type).toBe('image/png')
      expect(pngSize(icon.src)).toBe(icon.sizes)
    }
  })
})

describe('apple touch icon', () => {
  it('enlaza un PNG de 180 px', () => {
    const href = head.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href')

    expect(href).toBe('/apple-touch-icon.png')
    expect(pngSize(href ?? '')).toBe('180x180')
  })
})
