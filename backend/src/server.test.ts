import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const servidor = fileURLToPath(new URL('./server.ts', import.meta.url))

// Los casos de configuración inválida se prueban en el mismo proceso, en
// shared/arranque.test.ts. Aquí solo se comprueba que el proceso termina con el
// código que devuelve el arranque.
describe('server.ts', () => {
  it('termina con código 1 y nombra la variable si la configuración es inválida', () => {
    const resultado = spawnSync(process.execPath, [servidor], {
      env: {
        ...process.env,
        PORT: 'abc',
        DATABASE_URL: 'postgres://equitrak:equitrak@localhost:5432/equitrak',
      },
      encoding: 'utf8',
      timeout: 10_000,
    })

    expect(resultado.status).toBe(1)
    expect(resultado.stderr).toContain('No se pudo iniciar el servidor')
    expect(resultado.stderr).toContain('PORT')
  })
})
