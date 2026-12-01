import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const servidor = fileURLToPath(new URL('./server.ts', import.meta.url))

describe('server.ts', () => {
  it('no arranca si la configuración es inválida', () => {
    const resultado = spawnSync(process.execPath, [servidor], {
      env: { ...process.env, PORT: 'abc' },
      encoding: 'utf8',
      timeout: 10_000,
    })

    expect(resultado.status).toBe(1)
    expect(resultado.stderr).toContain('PORT')
  })
})
