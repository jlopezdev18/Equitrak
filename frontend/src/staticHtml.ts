const root = '<div id="root"></div>'

/**
 * Escribe `html` dentro de #root en el index.html compilado, para quien recibe la
 * página sin ejecutar JavaScript (buscadores, curl). Al cargar, React sustituye
 * ese contenido por la misma vista.
 */
export function withRootContent(indexHtml: string, html: string): string {
  if (!indexHtml.includes(root)) {
    throw new Error(`index.html no tiene el contenedor de React ${root}`)
  }
  return indexHtml.replace(root, `<div id="root">\n      ${html}\n    </div>`)
}
