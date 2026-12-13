import { z } from 'zod'

// Reglas de los formularios de login, registro y cambio de contraseña
// (docs/autenticacion.md, sección 3).
// El frontend las usa con react-hook-form y el backend con `validar()` (ADR 0002).
// Validan sin transformar: los valores se envían tal como se escribieron.

const patronCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const mensajes = {
  correo: 'Por favor, ingrese un correo electrónico válido.',
  contrasena: 'Por favor, ingrese su contraseña.',
  nombre: 'Por favor, ingrese su nombre y apellido.',
  telefono: 'Por favor, ingrese un número de teléfono válido.',
  longitudContrasena: 'La contraseña debe tener al menos 8 caracteres.',
  confirmacion: 'Por favor, confirme su contraseña.',
  noCoinciden: 'Las contraseñas no coinciden. Por favor, verifíquelas.',
  terminos: 'Debe aceptar los Términos del servicio y la Política de privacidad para continuar.',
}

/** Correo obligatorio y con formato válido, sin contar los espacios externos. */
const correo = z.string().refine((valor) => patronCorreo.test(valor.trim()), mensajes.correo)

/** Un teléfono tiene al menos 7 dígitos, aunque se escriba con espacios, guiones o «+». */
const patronTelefono = /^\+?[\d\s-]*$/

/**
 * Correo o teléfono con que se inicia sesión (JOS-73). Lo que lleva @ se
 * valida como correo; lo demás, como teléfono.
 */
const identificador = z.string().superRefine((valor, ctx) => {
  const texto = valor.trim()
  if (texto === '') {
    ctx.addIssue({
      code: 'custom',
      message: 'Por favor, ingrese su correo electrónico o teléfono.',
    })
  } else if (texto.includes('@')) {
    if (!patronCorreo.test(texto)) ctx.addIssue({ code: 'custom', message: mensajes.correo })
  } else if (!patronTelefono.test(texto) || texto.replace(/\D/g, '').length < 7) {
    ctx.addIssue({
      code: 'custom',
      message: 'Por favor, ingrese un correo electrónico o un teléfono válido.',
    })
  }
})

export const loginSchema = z.object({
  identifier: identificador,
  password: z.string().min(1, mensajes.contrasena),
  remember: z.boolean(),
})

export type DatosLogin = z.infer<typeof loginSchema>

/** Contraseña nueva: obligatoria y con un mínimo de 8 caracteres, como indica la plantilla. */
const contrasenaNueva = z.string().min(1, mensajes.contrasena).min(8, mensajes.longitudContrasena)

/** Lo mínimo para comparar las contraseñas aunque otros campos tengan errores. */
const contrasenasComparables = z.object({
  password: z.string(),
  passwordConfirm: z.string().min(1),
})

/** La confirmación debe coincidir exactamente con la contraseña. */
const confirmacionCoincide = {
  message: mensajes.noCoinciden,
  path: ['passwordConfirm'],
  // Zod omite las reglas del objeto si algún campo falla; esta debe mostrarse igual.
  when: ({ value }: { value: unknown }) => contrasenasComparables.safeParse(value).success,
}

export const registroSchema = z
  .object({
    name: z.string().refine((valor) => valor.trim() !== '', mensajes.nombre),
    email: correo,
    phone: z.string().refine((valor) => valor.trim().length >= 7, mensajes.telefono),
    password: contrasenaNueva,
    passwordConfirm: z.string().min(1, mensajes.confirmacion),
    terms: z.boolean().refine(Boolean, mensajes.terminos),
  })
  .refine((datos) => datos.passwordConfirm === datos.password, confirmacionCoincide)

export type DatosRegistro = z.infer<typeof registroSchema>

/**
 * Cambio obligatorio de una contraseña temporal (ADR 0006, docs/autenticacion.md):
 * `POST /api/auth/contrasena`. Usa los nombres y las reglas del registro.
 */
export const cambioContrasenaSchema = z
  .object({
    password: contrasenaNueva,
    passwordConfirm: z.string().min(1, mensajes.confirmacion),
  })
  .refine((datos) => datos.passwordConfirm === datos.password, confirmacionCoincide)

export type DatosCambioContrasena = z.infer<typeof cambioContrasenaSchema>

/**
 * Alta de un empleado por el admin desde «Personal»: `POST /api/personal`
 * (docs/personal.md). Usa los nombres y las reglas del registro, con mensajes
 * dirigidos al admin. El correo es opcional: no todos los empleados lo tienen,
 * y entran con su teléfono.
 */
export const nuevoEmpleadoSchema = z
  .object({
    name: z
      .string()
      .refine((valor) => valor.trim() !== '', 'Por favor, ingrese el nombre y apellido.'),
    phone: z.string().refine((valor) => valor.trim().length >= 7, mensajes.telefono),
    email: z
      .string()
      .refine((valor) => valor.trim() === '' || patronCorreo.test(valor.trim()), mensajes.correo),
    password: z
      .string()
      .min(1, 'Por favor, ingrese una contraseña.')
      .min(8, mensajes.longitudContrasena),
    passwordConfirm: z.string().min(1, 'Por favor, confirme la contraseña.'),
  })
  .refine((datos) => datos.passwordConfirm === datos.password, confirmacionCoincide)

export type DatosNuevoEmpleado = z.infer<typeof nuevoEmpleadoSchema>
