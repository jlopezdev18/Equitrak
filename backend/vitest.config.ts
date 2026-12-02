import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globalSetup: ['./src/test/global-setup.ts'],
    setupFiles: ['./src/test/setup.ts'],
    // Todos los archivos comparten la base de pruebas, así que se ejecutan de uno en uno.
    fileParallelism: false,
  },
})
