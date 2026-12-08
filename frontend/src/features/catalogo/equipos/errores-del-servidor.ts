import type { FieldErrors, FieldValues } from 'react-hook-form'

/** Los errores por campo de la API (ADR 0011), en el formato de react-hook-form. */
export function toFieldErrors<T extends FieldValues>(
  fieldErrors: Record<string, string> | undefined,
): FieldErrors<T> | undefined {
  if (!fieldErrors) return undefined
  const entries = Object.entries(fieldErrors).map(([name, message]) => [
    name,
    { type: 'server', message },
  ])
  return Object.fromEntries(entries) as FieldErrors<T>
}
