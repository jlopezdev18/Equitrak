import { useMemo } from 'react'
import { useForm, type FieldErrors, type FieldValues, type UseFormProps } from 'react-hook-form'
import { useFetcher } from 'react-router'
import type { AuthActionResult } from './types.ts'

function toFieldErrors<T extends FieldValues>(
  fieldErrors: Record<string, string> | undefined,
): FieldErrors<T> | undefined {
  if (!fieldErrors) return undefined
  const entries = Object.entries(fieldErrors).map(([name, message]) => [
    name,
    { type: 'server', message },
  ])
  return Object.fromEntries(entries) as FieldErrors<T>
}

/**
 * Formulario de autenticación unido a la action de su ruta. Los errores por campo
 * que devuelve la API entran en react-hook-form y se muestran junto a su campo.
 */
export function useAuthForm<T extends FieldValues>(options: UseFormProps<T>) {
  const fetcher = useFetcher<AuthActionResult>()
  const fieldErrors = fetcher.data?.fieldErrors
  // react-hook-form vuelve a aplicar `errors` cada vez que cambia su referencia.
  const errors = useMemo(() => toFieldErrors<T>(fieldErrors), [fieldErrors])
  const form = useForm<T>({ ...options, errors })

  return { form, fetcher }
}
