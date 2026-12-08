import { z } from 'zod'

// Reglas del formulario de clientes (docs/clientes.md). El frontend las usa con
// react-hook-form y el backend con `validar()` (ADR 0002). A diferencia de las de
// autenticación, normalizan los valores: el teléfono se guarda en E.164.

/** Formato E.164, el que acepta Twilio para enviar por WhatsApp (ADR 0017). */
const patronE164 = /^\+[1-9]\d{7,14}$/

/** Número local de Honduras: 8 dígitos, al que se antepone +504. */
const patronLocal = /^\d{8}$/

/**
 * Convierte el teléfono a E.164 o devuelve null si no es válido. Ignora espacios,
 * guiones, puntos y paréntesis. Sin «+», debe ser un número de Honduras de 8
 * dígitos; con «+», ya incluye su código de país.
 */
export function normalizarTelefono(valor: string): string | null {
  const compacto = valor.replace(/[\s().-]/g, '')
  const conCodigo = patronLocal.test(compacto) ? `+504${compacto}` : compacto
  return patronE164.test(conCodigo) ? conCodigo : null
}

const mensajes = {
  nombre: 'Por favor, ingrese el nombre del cliente.',
  tipo: 'Por favor, indique si el cliente es una persona o una empresa.',
  documento: 'Por favor, ingrese el documento del cliente.',
  telefono:
    'Por favor, ingrese un teléfono válido: 8 dígitos, o el número con su código de país (+1 555 123 4567).',
  direccion: 'Por favor, ingrese la dirección del cliente.',
  activo: 'Indique si el cliente queda activo o inactivo.',
}

/** Texto obligatorio, sin los espacios externos. */
const textoObligatorio = (mensaje: string) => z.string().trim().min(1, mensaje)

export const tiposCliente = ['persona', 'empresa'] as const

export type TipoCliente = (typeof tiposCliente)[number]

export const clienteSchema = z.object({
  nombre: textoObligatorio(mensajes.nombre),
  tipo: z.enum(tiposCliente, mensajes.tipo),
  documento: textoObligatorio(mensajes.documento),
  telefono: z.string().transform((valor, contexto) => {
    const telefono = normalizarTelefono(valor)
    if (telefono) return telefono
    contexto.addIssue({ code: 'custom', message: mensajes.telefono })
    return z.NEVER
  }),
  direccion: textoObligatorio(mensajes.direccion),
})

/** Valores del formulario tal como se escriben. */
export type ValoresCliente = z.input<typeof clienteSchema>

/** Datos ya normalizados que se guardan. */
export type DatosCliente = z.output<typeof clienteSchema>

/** Marca un cliente como inactivo o lo reactiva (borrado lógico, ADR 0012). */
export const estadoClienteSchema = z.object({
  activo: z.boolean(mensajes.activo),
})

export type EstadoCliente = z.infer<typeof estadoClienteSchema>
