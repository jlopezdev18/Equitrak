import { describe, expect, it } from 'vitest'
import { cargarConfig } from './config.ts'

const DATABASE_URL = 'postgres://equitrak:equitrak@localhost:5432/equitrak'

describe('cargarConfig', () => {
  it('usa los valores por defecto de las variables opcionales', () => {
    expect(cargarConfig({ DATABASE_URL })).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL,
    })
  })

  it('convierte PORT a número', () => {
    expect(cargarConfig({ DATABASE_URL, PORT: '8080', NODE_ENV: 'production' })).toEqual({
      NODE_ENV: 'production',
      PORT: 8080,
      DATABASE_URL,
    })
  })

  it('acepta el esquema postgresql:// que usa Neon', () => {
    const neon = 'postgresql://usuario:clave@ep-ejemplo.neon.tech/equitrak?sslmode=require'

    expect(cargarConfig({ DATABASE_URL: neon }).DATABASE_URL).toBe(neon)
  })

  it('rechaza una configuración inválida e indica la variable', () => {
    expect(() => cargarConfig({ DATABASE_URL, PORT: 'abc' })).toThrow(/PORT/)
  })

  it('exige DATABASE_URL', () => {
    expect(() => cargarConfig({})).toThrow(/DATABASE_URL/)
  })

  it('rechaza una DATABASE_URL que no es de PostgreSQL sin mostrar su valor', () => {
    const url = 'mysql://usuario:clave-secreta@localhost/equitrak'

    expect(() => cargarConfig({ DATABASE_URL: url })).toThrow(/DATABASE_URL/)
    expect(() => cargarConfig({ DATABASE_URL: url })).not.toThrow(/clave-secreta/)
  })
})
