import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const servidor = fileURLToPath(new URL('./server.ts', import.meta.url))

function arrancar(env: NodeJS.ProcessEnv) {
  const { DATABASE_URL: _ignorada, ...entorno } = process.env
  return spawnSync(process.execPath, [servidor], {
    env: { ...entorno, ...env },
    encoding: 'utf8',
    timeout: 10_000,
  })
}

describe('server.ts', () => {
  it('no arranca si la configuración es inválida', () => {
    const resultado = arrancar({
      PORT: 'abc',
      DATABASE_URL: 'postgres://equitrak:equitrak@localhost:5432/equitrak',
    })

    expect(resultado.status).toBe(1)
    expect(resultado.stderr).toContain('PORT')
  })

  it('no arranca si falta DATABASE_URL', () => {
    const resultado = arrancar({ PORT: '3999' })

    expect(resultado.status).toBe(1)
    expect(resultado.stderr).toContain('DATABASE_URL')
  })
})
