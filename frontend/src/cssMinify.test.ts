import { transform } from 'lightningcss'
import { describe, expect, it } from 'vitest'
import config from '../vite.config.ts'

/** Safari 16.4, el navegador más antiguo del objetivo por defecto de Vite 8. Ya admite `width <= 40rem`. */
const objetivoDeVite = { safari: (16 << 16) | (4 << 8) }

/** Minifica como `vite build`: Lightning CSS con las opciones de `css.lightningcss`. */
function minificar(css: string) {
  const { code } = transform({
    ...config.css?.lightningcss,
    filename: 'estilos.css',
    code: new TextEncoder().encode(css),
    minify: true,
    targets: objetivoDeVite,
  })
  return new TextDecoder().decode(code)
}

describe('minificación del CSS', () => {
  it('conserva min-width y max-width en las media queries', () => {
    const css = minificar(
      '@media (max-width: 40rem) { .a { color: red } } @media (min-width: 64rem) { .b { color: blue } }',
    )

    expect(css).toContain('@media (max-width:40rem)')
    expect(css).toContain('@media (min-width:64rem)')
  })

  it('no cambia las media queries que no son de ancho', () => {
    expect(minificar('@media (prefers-reduced-motion: reduce) { .a { animation: none } }')).toBe(
      '@media (prefers-reduced-motion:reduce){.a{animation:none}}',
    )
  })
})
