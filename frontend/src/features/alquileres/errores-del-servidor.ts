import type { FieldErrors, FieldValues } from 'react-hook-form'

/**
 * Los errores por campo de la API (ADR 0011) en el formato anidado de
 * react-hook-form: `lineas.1.equipoId` pasa a `{ lineas: [, { equipoId }] }`, así
 * que el error aparece junto al campo de esa línea y el foco va a él.
 */
export function aErroresDelFormulario<T extends FieldValues>(
  campos: Record<string, string> | undefined,
): FieldErrors<T> | undefined {
  if (!campos) return undefined
  const errores: Record<string, unknown> = {}
  for (const [ruta, message] of Object.entries(campos)) {
    const partes = ruta.split('.')
    let nivel = errores
    for (const [posicion, parte] of partes.slice(0, -1).entries()) {
      const siguienteEsIndice = /^\d+$/.test(partes[posicion + 1])
      nivel[parte] ??= siguienteEsIndice ? [] : {}
      nivel = nivel[parte] as Record<string, unknown>
    }
    nivel[partes.at(-1) ?? ruta] = { type: 'server', message }
  }
  return errores as FieldErrors<T>
}
