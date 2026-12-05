import type { DatosRegistro } from '@equitrak/shared'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import { verificarContrasena } from './contrasenas.ts'
import { personal } from './schema.ts'

function datosRegistro(datos: Partial<DatosRegistro> = {}): DatosRegistro {
  return {
    name: 'Ana López',
    email: 'ana@gmail.com',
    phone: '9999-0000',
    password: 'prueba123',
    passwordConfirm: 'prueba123',
    terms: true,
    ...datos,
  }
}

function registrar(datos: object) {
  return request(crearAppDePrueba()).post('/api/auth/registro').send(datos)
}

describe('POST /api/auth/registro', () => {
  it('responde 201 y crea una cuenta pendiente de empleado', async () => {
    const respuesta = await registrar(datosRegistro())

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toEqual({
      id: expect.any(Number),
      nombreCompleto: 'Ana López',
      correo: 'ana@gmail.com',
      telefono: '9999-0000',
      rol: 'empleado',
      estadoCuenta: 'pendiente',
    })
    const filas = await baseDePruebas().select().from(personal)
    expect(filas).toMatchObject([
      { id: respuesta.body.id, rol: 'empleado', estadoCuenta: 'pendiente', activo: true },
    ])
  })

  it('guarda la contraseña cifrada con argon2id y no la devuelve', async () => {
    const respuesta = await registrar(
      datosRegistro({ password: ' clave123 ', passwordConfirm: ' clave123 ' }),
    )

    const [{ hashContrasena }] = await baseDePruebas().select().from(personal)
    expect(hashContrasena).toMatch(/^\$argon2id\$/)
    await expect(verificarContrasena(' clave123 ', hashContrasena)).resolves.toBe(true)
    expect(JSON.stringify(respuesta.body)).not.toContain('clave123')
    expect(respuesta.body).not.toHaveProperty('hashContrasena')
  })

  it('guarda el correo en minúsculas y sin espacios externos en ningún campo', async () => {
    const respuesta = await registrar(
      datosRegistro({ name: '  Ana López ', email: ' Ana@Gmail.com ', phone: ' 9999-0000 ' }),
    )

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toMatchObject({
      nombreCompleto: 'Ana López',
      correo: 'ana@gmail.com',
      telefono: '9999-0000',
    })
  })

  it('responde 409 con el error en el campo de correo si ya está registrado', async () => {
    await registrar(datosRegistro({ email: 'ana@gmail.com' }))

    const respuesta = await registrar(datosRegistro({ email: ' ANA@gmail.com ' }))

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'CORREO_REGISTRADO',
        mensaje: 'Revise los campos marcados.',
        campos: { email: 'Ya existe una cuenta con este correo electrónico.' },
      },
    })
    expect(await baseDePruebas().select().from(personal)).toHaveLength(1)
  })

  it('responde 400 con un mensaje por campo y no crea la cuenta si los datos no son válidos', async () => {
    const respuesta = await registrar(
      datosRegistro({ email: 'ana@', phone: '123', passwordConfirm: 'otra1234', terms: false }),
    )

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'VALIDACION',
        mensaje: 'Revise los campos marcados.',
        campos: {
          email: 'Por favor, ingrese un correo electrónico válido.',
          phone: 'Por favor, ingrese un número de teléfono válido.',
          passwordConfirm: 'Las contraseñas no coinciden. Por favor, verifíquelas.',
          terms:
            'Debe aceptar los Términos del servicio y la Política de privacidad para continuar.',
        },
      },
    })
    expect(await baseDePruebas().select().from(personal)).toEqual([])
  })

  it('responde 400 si falta el cuerpo de la petición', async () => {
    const respuesta = await request(crearAppDePrueba()).post('/api/auth/registro')

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.codigo).toBe('VALIDACION')
  })
})
