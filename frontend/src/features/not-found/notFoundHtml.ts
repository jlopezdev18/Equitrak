/**
 * Contenido estático de NotFoundPage.tsx, para quien recibe el 404 sin ejecutar
 * JavaScript (buscadores, curl). Al cargar, React lo sustituye por la misma página.
 * notFoundHtml.test.tsx comprueba que ambos coinciden.
 */
const staticPage = `<main class="not-found-page">
        <svg class="not-found-mark" viewBox="0 0 64 64" aria-hidden="true">
          <path fill="#146776" d="M19 9h38l-8 12H11Z" />
          <path fill="#0F5C5C" d="M12 26h38l-8 12H4Z" />
          <path fill="#D6723A" d="M22 43h38l-8 12H14Z" />
        </svg>
        <p class="not-found-code">Error 404</p>
        <h1>Página no encontrada</h1>
        <p>La dirección que abrió no existe o ya no está disponible.</p>
        <a class="not-found-link" href="/">Volver al inicio</a>
      </main>`

const root = '<div id="root"></div>'

/**
 * Crea el 404.html a partir del index.html compilado: el mismo documento, con la
 * página no encontrada dentro de #root, su título y `noindex`. Vercel lo sirve con
 * estado 404 en las rutas que no son del frontend (backend/src/scripts/salida-vercel.ts).
 */
export function notFoundHtml(indexHtml: string): string {
  if (!indexHtml.includes(root)) {
    throw new Error(`index.html no tiene el contenedor de React ${root}`)
  }
  return indexHtml
    .replace(/<title>[^<]*<\/title>/, '<title>Página no encontrada — Equitrak</title>')
    .replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')
    .replace(root, `<div id="root">\n      ${staticPage}\n    </div>`)
}
