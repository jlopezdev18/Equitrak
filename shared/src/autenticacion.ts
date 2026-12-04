import { z } from 'zod'

// Reglas de los formularios de login y registro (docs/autenticacion.md, sección 3).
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

export const loginSchema = z.object({
  email: correo,
  password: z.string().min(1, mensajes.contrasena),
  remember: z.boolean(),
})

export type DatosLogin = z.infer<typeof loginSchema>

/** Lo mínimo para comparar las contraseñas aunque otros campos tengan errores. */
const contrasenasComparables = z.object({
  password: z.string(),
  passwordConfirm: z.string().min(1),
})

export const registroSchema = z
  .object({
    name: z.string().refine((valor) => valor.trim() !== '', mensajes.nombre),
    email: correo,
    phone: z.string().refine((valor) => valor.trim().length >= 7, mensajes.telefono),
    password: z.string().min(1, mensajes.contrasena).min(8, mensajes.longitudContrasena),
    passwordConfirm: z.string().min(1, mensajes.confirmacion),
    terms: z.boolean().refine(Boolean, mensajes.terminos),
  })
  .refine((datos) => datos.passwordConfirm === datos.password, {
    message: mensajes.noCoinciden,
    path: ['passwordConfirm'],
    // Zod omite las reglas del objeto si algún campo falla; esta debe mostrarse igual.
    when: ({ value }) => contrasenasComparables.safeParse(value).success,
  })

export type DatosRegistro = z.infer<typeof registroSchema>
