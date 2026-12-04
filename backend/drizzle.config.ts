import { existsSync } from 'node:fs'
import { defineConfig } from 'drizzle-kit'

if (existsSync('.env')) process.loadEnvFile('.env')

export default defineConfig({
  dialect: 'postgresql',
  // Cada módulo define sus tablas en su propio schema.ts (ADR 0001).
  schema: './src/modules/*/schema.ts',
  out: './drizzle',
  // Igual que en crearDb: camelCase en TypeScript, snake_case en la base (ADR 0015).
  casing: 'snake_case',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
})
