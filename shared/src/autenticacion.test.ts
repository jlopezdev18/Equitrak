import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import {
  cambioContrasenaSchema,
  loginSchema,
  nuevoEmpleadoSchema,
  registroSchema,
  type DatosCambioContrasena,
  type DatosLogin,
  type DatosNuevoEmpleado,
  type DatosRegistro,
} from './index.ts'

/** Primer mensaje de cada campo, como lo muestra el formulario. */
function mensajes(schema: z.ZodType, datos: unknown): Record<string, string> {
  const resultado = schema.safeParse(datos)
  const porCampo: Record<string, string> = {}
  for (const issue of resultado.error?.issues ?? []) {
    porCampo[issue.path.join('.')] ??= issue.message
  }
  return porCampo
}

const loginValido: DatosLogin = {
  identifier: 'ana@gmail.com',
  password: 'clave123',
  remember: false,
}

const registroValido: DatosRegistro = {
  name: 'Ana López',
  email: 'ana@gmail.com',
  phone: '9999-0000',
  password: 'prueba123',
  passwordConfirm: 'prueba123',
  terms: true,
}

const correoInvalido = 'Por favor, ingrese un correo electrónico válido.'

describe('loginSchema', () => {
  it('acepta el login y conserva los valores tal como se escribieron', () => {
    const datos = { identifier: '  ana@gmail.com ', password: ' clave123 ', remember: true }

    expect(loginSchema.parse(datos)).toEqual(datos)
  })

  it.each(['9999-0000', ' +504 9999 0000 ', '99990000'])('acepta el teléfono %j', (identifier) => {
    expect(mensajes(loginSchema, { ...loginValido, identifier })).toEqual({})
  })

  it.each(['', '   '])('exige el correo o el teléfono: %j', (identifier) => {
    expect(mensajes(loginSchema, { ...loginValido, identifier })).toEqual({
      identifier: 'Por favor, ingrese su correo electrónico o teléfono.',
    })
  })

  it.each(['ana@gmail', '@gmail.com', 'ana@'])('rechaza el correo %j', (identifier) => {
    expect(mensajes(loginSchema, { ...loginValido, identifier })).toEqual({
      identifier: correoInvalido,
    })
  })

  it.each(['correo-invalido', '123456', '9999-00'])(
    'rechaza lo que no es correo ni teléfono: %j',
    (identifier) => {
      expect(mensajes(loginSchema, { ...loginValido, identifier })).toEqual({
        identifier: 'Por favor, ingrese un correo electrónico o un teléfono válido.',
      })
    },
  )

  it('exige la contraseña sin aplicar la longitud mínima del registro', () => {
    expect(mensajes(loginSchema, { ...loginValido, password: '' })).toEqual({
      password: 'Por favor, ingrese su contraseña.',
    })
    expect(loginSchema.safeParse({ ...loginValido, password: '1' }).success).toBe(true)
  })
})

describe('registroSchema', () => {
  it('acepta el registro y conserva los valores tal como se escribieron', () => {
    const datos = { ...registroValido, name: ' Ana ', phone: ' 1234567 ' }

    expect(registroSchema.parse(datos)).toEqual(datos)
  })

  it.each(['', '   '])('exige el nombre: %j', (name) => {
    expect(mensajes(registroSchema, { ...registroValido, name })).toEqual({
      name: 'Por favor, ingrese su nombre y apellido.',
    })
  })

  it('rechaza un correo inválido', () => {
    expect(mensajes(registroSchema, { ...registroValido, email: 'correo-invalido' })).toEqual({
      email: correoInvalido,
    })
  })

  it.each([
    ['', false],
    ['   ', false],
    [' 123456 ', false],
    [' 1234567 ', true],
  ] as const)('valida el teléfono %j sin los espacios externos', (phone, valido) => {
    const resultado = mensajes(registroSchema, { ...registroValido, phone })

    expect(resultado).toEqual(
      valido ? {} : { phone: 'Por favor, ingrese un número de teléfono válido.' },
    )
  })

  it.each([
    ['', 'Por favor, ingrese su contraseña.'],
    ['1234567', 'La contraseña debe tener al menos 8 caracteres.'],
    ['12345678', undefined],
    [' 123456 ', undefined],
  ] as const)('valida la contraseña %j, incluidos sus espacios', (password, mensaje) => {
    const resultado = mensajes(registroSchema, {
      ...registroValido,
      password,
      passwordConfirm: password || 'prueba123',
    })

    expect(resultado.password).toBe(mensaje)
  })

  it('exige la confirmación de la contraseña', () => {
    expect(mensajes(registroSchema, { ...registroValido, passwordConfirm: '' })).toEqual({
      passwordConfirm: 'Por favor, confirme su contraseña.',
    })
  })

  it('rechaza contraseñas que no coinciden exactamente', () => {
    expect(mensajes(registroSchema, { ...registroValido, passwordConfirm: 'prueba123 ' })).toEqual({
      passwordConfirm: 'Las contraseñas no coinciden. Por favor, verifíquelas.',
    })
  })

  it('informa de la confirmación incorrecta junto con los errores de otros campos', () => {
    expect(
      mensajes(registroSchema, {
        ...registroValido,
        name: '',
        passwordConfirm: 'diferente123',
        terms: false,
      }),
    ).toEqual({
      name: 'Por favor, ingrese su nombre y apellido.',
      passwordConfirm: 'Las contraseñas no coinciden. Por favor, verifíquelas.',
      terms: 'Debe aceptar los Términos del servicio y la Política de privacidad para continuar.',
    })
  })

  it('exige aceptar los términos', () => {
    expect(mensajes(registroSchema, { ...registroValido, terms: false })).toEqual({
      terms: 'Debe aceptar los Términos del servicio y la Política de privacidad para continuar.',
    })
  })
})

describe('cambioContrasenaSchema', () => {
  const cambioValido: DatosCambioContrasena = {
    password: 'nueva1234',
    passwordConfirm: 'nueva1234',
  }

  it('acepta la contraseña nueva tal como se escribió', () => {
    const datos = { password: ' nueva12 ', passwordConfirm: ' nueva12 ' }

    expect(cambioContrasenaSchema.parse(datos)).toEqual(datos)
  })

  it.each([
    ['', 'Por favor, ingrese su contraseña.'],
    ['1234567', 'La contraseña debe tener al menos 8 caracteres.'],
    ['12345678', undefined],
  ] as const)('exige al menos 8 caracteres: %j', (password, mensaje) => {
    const resultado = mensajes(cambioContrasenaSchema, {
      password,
      passwordConfirm: password || 'nueva1234',
    })

    expect(resultado.password).toBe(mensaje)
  })

  it('exige la confirmación', () => {
    expect(mensajes(cambioContrasenaSchema, { ...cambioValido, passwordConfirm: '' })).toEqual({
      passwordConfirm: 'Por favor, confirme su contraseña.',
    })
  })

  it('rechaza una confirmación que no coincide exactamente', () => {
    expect(
      mensajes(cambioContrasenaSchema, { ...cambioValido, passwordConfirm: 'nueva1234 ' }),
    ).toEqual({
      passwordConfirm: 'Las contraseñas no coinciden. Por favor, verifíquelas.',
    })
  })

  it('informa de la confirmación incorrecta aunque la contraseña sea corta', () => {
    expect(
      mensajes(cambioContrasenaSchema, { password: 'corta', passwordConfirm: 'otra' }),
    ).toEqual({
      password: 'La contraseña debe tener al menos 8 caracteres.',
      passwordConfirm: 'Las contraseñas no coinciden. Por favor, verifíquelas.',
    })
  })
})

describe('nuevoEmpleadoSchema', () => {
  const empleadoValido: DatosNuevoEmpleado = {
    name: 'Luis Mejía',
    phone: '9999-1234',
    email: '',
    password: 'clave123',
    passwordConfirm: 'clave123',
  }

  it('acepta un empleado sin correo y conserva los valores tal como se escribieron', () => {
    const datos = { ...empleadoValido, name: ' Luis Mejía ', phone: ' 9999-1234 ' }

    expect(nuevoEmpleadoSchema.parse(datos)).toEqual(datos)
  })

  it.each(['', '   '])('admite el correo vacío: %j', (email) => {
    expect(mensajes(nuevoEmpleadoSchema, { ...empleadoValido, email })).toEqual({})
  })

  it('acepta un correo válido', () => {
    expect(mensajes(nuevoEmpleadoSchema, { ...empleadoValido, email: ' Luis@Gmail.com ' })).toEqual(
      {},
    )
  })

  it('informa de cada campo con un mensaje dirigido al admin', () => {
    const resultado = mensajes(nuevoEmpleadoSchema, {
      name: ' ',
      phone: '123',
      email: 'luis@',
      password: '',
      passwordConfirm: '',
    })

    expect(resultado).toEqual({
      name: 'Por favor, ingrese el nombre y apellido.',
      phone: 'Por favor, ingrese un número de teléfono válido.',
      email: 'Por favor, ingrese un correo electrónico válido.',
      password: 'Por favor, ingrese una contraseña.',
      passwordConfirm: 'Por favor, confirme la contraseña.',
    })
  })

  it.each([
    ['1234567', 'La contraseña debe tener al menos 8 caracteres.'],
    ['12345678', undefined],
  ] as const)('exige al menos 8 caracteres: %j', (password, mensaje) => {
    const resultado = mensajes(nuevoEmpleadoSchema, {
      ...empleadoValido,
      password,
      passwordConfirm: password,
    })

    expect(resultado.password).toBe(mensaje)
  })

  it('rechaza una confirmación que no coincide exactamente', () => {
    const resultado = mensajes(nuevoEmpleadoSchema, {
      ...empleadoValido,
      passwordConfirm: 'clave123 ',
    })

    expect(resultado).toEqual({
      passwordConfirm: 'Las contraseñas no coinciden. Por favor, verifíquelas.',
    })
  })
})
