import { createContext, use, useState, type ReactNode } from 'react'
import type { FieldErrors, FieldValues, UseFormReturn } from 'react-hook-form'
import { Link, type FetcherWithComponents } from 'react-router'
import FormFeedback from './FormFeedback.tsx'
import type { AuthActionResult, PreviewFeedback } from '../types.ts'

const ShowPreviewContext = createContext<((message: string) => void) | null>(null)

function useShowPreview() {
  const showPreview = use(ShowPreviewContext)
  if (!showPreview) throw new Error('Los avisos de vista previa deben estar dentro de AuthForm.')
  return showPreview
}

/**
 * Devuelve el mensaje del primer campo inválido en el orden de los campos, que es
 * el de los valores por defecto. El esquema puede informar los errores en otro
 * orden: la coincidencia de contraseñas se valida después que los términos.
 */
function firstErrorMessage(errors: FieldErrors, fieldNames: string[]) {
  for (const name of fieldNames) {
    const message = errors[name]?.message
    if (typeof message === 'string' && message) return message
  }
  return undefined
}

interface AuthFormProps<T extends FieldValues> {
  form: UseFormReturn<T>
  fetcher: FetcherWithComponents<AuthActionResult>
  id: string
  label: string
  children: ReactNode
}

export default function AuthForm<T extends FieldValues>({
  form,
  fetcher,
  id,
  label,
  children,
}: AuthFormProps<T>) {
  const {
    handleSubmit,
    clearErrors,
    formState: { errors, defaultValues },
  } = form
  const [preview, setPreview] = useState<PreviewFeedback | null>(null)
  const [dismissedResult, setDismissedResult] = useState<AuthActionResult>()
  const result = fetcher.data === dismissedResult ? undefined : fetcher.data
  const errorMessage = firstErrorMessage(errors, Object.keys(defaultValues ?? {}))
  const feedback: PreviewFeedback | null = errorMessage
    ? { type: 'error', message: errorMessage }
    : (preview ?? result ?? null)

  function clearFeedback() {
    if (Object.keys(errors).length) clearErrors()
    if (preview) setPreview(null)
    if (result) setDismissedResult(result)
  }

  function showPreview(message: string) {
    clearErrors()
    if (result) setDismissedResult(result)
    setPreview({ type: 'info', message })
  }

  return (
    <form
      className="form"
      id={id}
      aria-label={label}
      noValidate
      onSubmit={handleSubmit(async (values) => {
        setPreview(null)
        await fetcher.submit(values, { method: 'post', encType: 'application/json' })
      })}
      onChange={clearFeedback}
    >
      <ShowPreviewContext value={showPreview}>{children}</ShowPreviewContext>
      <FormFeedback id={`${id}-feedback`} feedback={feedback} />
    </form>
  )
}

interface PreviewTriggerProps {
  message: string
  children: ReactNode
}

export function PreviewButton({ message, children }: PreviewTriggerProps) {
  const showPreview = useShowPreview()

  return (
    <button className="text-link" type="button" onClick={() => showPreview(message)}>
      {children}
    </button>
  )
}

export function PreviewLink({ href, message, children }: PreviewTriggerProps & { href: string }) {
  const showPreview = useShowPreview()

  return (
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault()
        showPreview(message)
      }}
    >
      {children}
    </a>
  )
}

interface AuthSwitchProps {
  prompt: string
  to: string
  children: ReactNode
}

export function AuthSwitch({ prompt, to, children }: AuthSwitchProps) {
  return (
    <p className="auth-switch">
      {prompt}{' '}
      <Link className="switch-link" to={to}>
        {children}
      </Link>
    </p>
  )
}
