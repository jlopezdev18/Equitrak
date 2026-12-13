import { count, eq } from 'drizzle-orm'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { personal } from '../modules/auth/schema.ts'
import { ejecutarTarea } from '../shared/arranque.ts'
import { baseDePruebas, crearAppDePrueba, urlBaseDePruebas } from '../test/base-de-pruebas.ts'
import { crearPersonal } from '../test/datos-de-prueba.ts'
import { sembrarAdmin } from './primer-admin.ts'

const fallo = 'No se pudo crear el admin'

const variablesAdmin = {
  ADMIN_NOMBRE: 'Admin Equitrak',
  ADMIN_CORREO: 'admin@equitrak.hn',
  ADMIN_TELEFONO: '9999-0000',
  ADMIN_CONTRASENA: 'clave-secreta-123',
}

let consolaLog: MockInstance<typeof console.log>
let consolaError: MockInstance<typeof console.error>

beforeEach(() => {
  consolaLog = vi.spyOn(console, 'log').mockImplementation(() => {})
  consolaError = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  consolaLog.mockRestore()
  consolaError.mockRestore()
})

function sembrar(variables: Record<string, string | undefined> = {}) {
  const env = { DATABASE_URL: urlBaseDePruebas(), ...variablesAdmin, ...variables }
  return ejecutarTarea(sembrarAdmin, { env, fallo })
}

function iniciarSesion(identifier: string, password: string) {
  return request(crearAppDePrueba())
    .post('/api/auth/login')
    .send({ identifier, password, remember: false })
}

async function cuentasDePersonal(): Promise<number> {
  const [{ total }] = await baseDePruebas().select({ total: count() }).from(personal)
  return total
}

const mensajes = (espia: MockInstance) => espia.mock.calls.flat().join('\n')

describe('sembrarAdmin', () => {
  it('crea un admin aprobado que puede iniciar sesión', async () => {
    await expect(sembrar()).resolves.toBe(0)

    const respuesta = await iniciarSesion('admin@equitrak.hn', 'clave-secreta-123')
    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({
      nombreCompleto: 'Admin Equitrak',
      correo: 'admin@equitrak.hn',
      telefono: '9999-0000',
      rol: 'admin',
      estadoCuenta: 'aprobada',
    })
    expect(mensajes(consolaLog)).toContain('Admin creado: admin@equitrak.hn')
  })

  it('guarda el correo normalizado y el nombre y el teléfono sin espacios externos', async () => {
    await sembrar({
      ADMIN_NOMBRE: ' Admin Equitrak ',
      ADMIN_CORREO: ' Admin@Equitrak.HN ',
      ADMIN_TELEFONO: ' 9999-0000 ',
    })

    const [cuenta] = await baseDePruebas().select().from(personal)
    expect(cuenta).toMatchObject({
      nombreCompleto: 'Admin Equitrak',
      correo: 'admin@equitrak.hn',
      telefono: '9999-0000',
    })
  })

  it('al repetirlo no duplica la cuenta, no falla y conserva la contraseña', async () => {
    await expect(sembrar()).resolves.toBe(0)
    await expect(
      sembrar({ ADMIN_CORREO: 'ADMIN@equitrak.hn', ADMIN_CONTRASENA: 'otra-clave-456' }),
    ).resolves.toBe(0)

    expect(await cuentasDePersonal()).toBe(1)
    expect(mensajes(consolaLog)).toContain('El admin admin@equitrak.hn ya existe; no se modificó.')
    expect((await iniciarSesion('admin@equitrak.hn', 'clave-secreta-123')).status).toBe(200)
  })

  it.each(['ADMIN_NOMBRE', 'ADMIN_CORREO', 'ADMIN_TELEFONO', 'ADMIN_CONTRASENA'])(
    'termina con código 1 y un mensaje claro si falta %s',
    async (variable) => {
      await expect(sembrar({ [variable]: undefined })).resolves.toBe(1)

      expect(mensajes(consolaError)).toContain(`${fallo}: Variables del admin inválidas.`)
      expect(mensajes(consolaError)).toContain(`${variable}: falta la variable.`)
      expect(await cuentasDePersonal()).toBe(0)
    },
  )

  it.each([
    ['ADMIN_NOMBRE', '   ', 'no puede estar vacía.'],
    ['ADMIN_CORREO', 'admin@equitrak', 'debe ser un correo electrónico válido.'],
    ['ADMIN_TELEFONO', '123456', 'debe tener al menos 7 caracteres.'],
    ['ADMIN_CONTRASENA', 'corta12', 'debe tener al menos 8 caracteres.'],
  ])('rechaza %s=%j sin mostrar su valor', async (variable, valor, mensaje) => {
    await expect(sembrar({ [variable]: valor })).resolves.toBe(1)

    expect(mensajes(consolaError)).toContain(`${variable}: ${mensaje}`)
    expect(mensajes(consolaError)).not.toContain('clave-secreta-123')
    expect(await cuentasDePersonal()).toBe(0)
  })

  it('no convierte en admin una cuenta existente que no lo es', async () => {
    await crearPersonal({ correo: 'admin@equitrak.hn', rol: 'empleado', estadoCuenta: 'pendiente' })

    await expect(sembrar()).resolves.toBe(1)

    expect(mensajes(consolaError)).toContain(
      'Ya existe la cuenta admin@equitrak.hn, pero no es un admin aprobado.',
    )
    const [cuenta] = await baseDePruebas()
      .select()
      .from(personal)
      .where(eq(personal.correo, 'admin@equitrak.hn'))
    expect(cuenta).toMatchObject({ rol: 'empleado', estadoCuenta: 'pendiente' })
  })
})
