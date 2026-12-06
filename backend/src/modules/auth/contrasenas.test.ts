import { cambioContrasenaSchema } from '@equitrak/shared'
import { describe, expect, it } from 'vitest'
import { cifrarContrasena, generarContrasenaTemporal, verificarContrasena } from './contrasenas.ts'

describe('cifrarContrasena', () => {
  it('devuelve un hash argon2id en formato PHC sin la contraseña en claro', async () => {
    const hash = await cifrarContrasena('prueba123')

    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]+$/)
    expect(hash).not.toContain('prueba123')
  })

  it('usa una sal distinta en cada hash', async () => {
    const [primero, segundo] = await Promise.all([
      cifrarContrasena('prueba123'),
      cifrarContrasena('prueba123'),
    ])

    expect(primero).not.toBe(segundo)
  })
})

describe('verificarContrasena', () => {
  it('acepta la contraseña con la que se creó el hash, espacios incluidos', async () => {
    const hash = await cifrarContrasena(' prueba123 ')

    await expect(verificarContrasena(' prueba123 ', hash)).resolves.toBe(true)
  })

  it.each(['prueba124', 'prueba123 ', 'PRUEBA123', ''])(
    'rechaza la contraseña %j',
    async (otra) => {
      const hash = await cifrarContrasena('prueba123')

      await expect(verificarContrasena(otra, hash)).resolves.toBe(false)
    },
  )

  it.each([
    '',
    'texto-plano',
    '$argon2i$v=19$m=19456,t=2,p=1$c2FsdHNhbHRzYWx0$aGFzaA',
    '$argon2id$v=19$m=19456,t=2$c2FsdHNhbHRzYWx0$aGFzaA',
  ])('rechaza un hash guardado con formato inválido: %j', async (hash) => {
    await expect(verificarContrasena('prueba123', hash)).resolves.toBe(false)
  })
})

describe('generarContrasenaTemporal', () => {
  it('genera 12 caracteres fáciles de dictar, sin 0, O, 1, I ni l', () => {
    const contrasena = generarContrasenaTemporal()

    expect(contrasena).toMatch(/^[A-HJ-NP-Za-km-z2-9]{12}$/)
  })

  it('cumple las reglas de una contraseña nueva', () => {
    const contrasena = generarContrasenaTemporal()

    const resultado = cambioContrasenaSchema.safeParse({
      password: contrasena,
      passwordConfirm: contrasena,
    })

    expect(resultado.success).toBe(true)
  })

  it('genera una contraseña distinta en cada llamada', () => {
    const generadas = new Set(Array.from({ length: 50 }, generarContrasenaTemporal))

    expect(generadas.size).toBe(50)
  })
})
