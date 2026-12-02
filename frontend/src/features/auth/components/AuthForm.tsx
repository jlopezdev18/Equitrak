import { createContext, use, useState, type ReactNode } from 'react'
import type { FieldErrors, FieldValues, UseFormReturn } from 'react-hook-form'
import { Link, useFetcher } from 'react-router'
import FormFeedback from './FormFeedback.tsx'
import type { PreviewFeedback } from '../types.ts'

const ShowPreviewContext = createContext<((message: string) => void) | null>(null)

function useShowPreview() {
  const showPreview = use(ShowPreviewContext)
  if (!showPreview) throw new Error('Los avisos de vista previa deben estar dentro de AuthForm.')
  return showPreview
}

/** Devuelve el mensaje del primer campo inválido, en el orden en que se registraron. */
function firstErrorMessage(errors: FieldErrors) {
  for (const error of Object.values(errors)) {
    if (typeof error?.message === 'string' && error.message) return error.message
  }
  return undefined
}

interface AuthFormProps<T extends FieldValues> {
  form: UseFormReturn<T>
  id: string
  label: string
  children: ReactNode
}

export default function AuthForm<T extends FieldValues>({
  form,
  id,
  label,
  children,
}: AuthFormProps<T>) {
  const {
    handleSubmit,
    clearErrors,
    formState: { errors },
  } = form
  const fetcher = useFetcher<PreviewFeedback>()
  const [preview, setPreview] = useState<PreviewFeedback | null>(null)
  const [dismissedResult, setDismissedResult] = useState<PreviewFeedback>()
  const result = fetcher.data === dismissedResult ? undefined : fetcher.data
  const errorMessage = firstErrorMessage(errors)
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
