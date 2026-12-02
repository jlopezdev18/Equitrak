// Genera .vercel/output para `vercel deploy --prebuilt`: `npm run build:vercel`.
// Requiere el frontend ya compilado en frontend/dist.
import { fileURLToPath } from 'node:url'
import { describirCausas } from '../shared/errors.ts'
import { construirSalidaVercel } from './salida-vercel.ts'

const raiz = new URL('../../../', import.meta.url)

try {
  await construirSalidaVercel({
    frontendDist: fileURLToPath(new URL('frontend/dist', raiz)),
    salida: fileURLToPath(new URL('.vercel/output', raiz)),
  })
  console.log('Salida de Vercel generada en .vercel/output.')
} catch (error) {
  console.error(`No se pudo generar la salida de Vercel: ${describirCausas(error)}`)
  process.exit(1)
}
