// Se ejecuta tras `vitest run --coverage` (npm run coverage). Deja las rutas de
// coverage/lcov.info y coverage/coverage-summary.json relativas a la raíz y con
// «/», para que los reportes que se suben al repositorio no dependan de la
// máquina ni del sistema operativo que los generó.
import { readFileSync, writeFileSync } from 'node:fs'
import { relative, resolve, sep } from 'node:path'

const raiz = resolve(import.meta.dirname, '..')
const lcov = resolve(raiz, 'coverage/lcov.info')
const resumen = resolve(raiz, 'coverage/coverage-summary.json')

/** Ruta relativa a la raíz con «/», tanto si llega absoluta como relativa. */
function rutaRelativa(ruta: string): string {
  return relative(raiz, resolve(raiz, ruta)).split(sep).join('/')
}

const lineas = readFileSync(lcov, 'utf8').replaceAll(
  /^SF:(.+)$/gm,
  (_, ruta: string) => `SF:${rutaRelativa(ruta)}`,
)
writeFileSync(lcov, lineas)

const porArchivo = JSON.parse(readFileSync(resumen, 'utf8')) as Record<string, unknown>
const normalizado = Object.fromEntries(
  Object.entries(porArchivo).map(([ruta, datos]) => [
    ruta === 'total' ? ruta : rutaRelativa(ruta),
    datos,
  ]),
)
writeFileSync(resumen, `${JSON.stringify(normalizado, null, 2)}\n`)
