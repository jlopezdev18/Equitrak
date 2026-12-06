import { defineConfig } from 'vitest/config'

// Configuración de la raíz para `npm run coverage`: ejecuta las suites de los tres
// paquetes, cada una con su propia configuración (jsdom en el frontend; PostgreSQL
// y archivos en serie en el backend), y reúne la cobertura en coverage/.
// `npm test` sigue ejecutando cada paquete con su configuración, sin cobertura.
export default defineConfig({
  test: {
    projects: ['shared', 'backend/vitest.config.ts', 'frontend/vite.config.ts'],
    coverage: {
      provider: 'v8',
      // lcov.info para SonarCloud y el resumen en JSON, sin el reporte HTML.
      reporter: ['text', 'lcovonly', 'json-summary'],
      reportsDirectory: 'coverage',
      include: ['{shared,backend,frontend}/src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.{ts,tsx}',
        '**/*.d.ts',
        // Ayudantes que solo usan las pruebas.
        '**/src/test/**',
        // Scripts de línea de comandos: migrar, sembrar, exportar y empaquetar.
        'backend/src/scripts/**',
      ],
      // Mínimo de la rúbrica: la CI falla si la cobertura de líneas baja de aquí.
      thresholds: { lines: 60 },
    },
  },
})
