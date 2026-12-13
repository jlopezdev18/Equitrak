import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

// La URL y las credenciales del admin vienen de e2e/.env, que no se sube al repo
// (ver .env.example). Las variables del entorno tienen prioridad sobre el archivo.
const archivoEnv = new URL('.env', import.meta.url)
if (existsSync(archivoEnv)) process.loadEnvFile(archivoEnv)

/**
 * Guion de la demo (JOS-66). Recorre la aplicación desplegada y escribe datos
 * reales, así que no forma parte de `npm run check` ni de la CI. Nunca reintenta:
 * un segundo intento repetiría altas y reservas a medias.
 */
export default defineConfig({
  testDir: '.',
  testMatch: 'guion-demo.spec.ts',
  outputDir: 'resultados',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  // Diez pasos contra una función de Vercel que puede arrancar en frío.
  timeout: 5 * 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { outputFolder: 'informe', open: 'never' }]],
  use: {
    baseURL: process.env.E2E_URL,
    locale: 'es-HN',
    timezoneId: 'America/Tegucigalpa',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
