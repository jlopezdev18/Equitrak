import { zodResolver } from '@hookform/resolvers/zod'
import {
  clienteSchema,
  tiposCliente,
  type DatosCliente,
  type ValoresCliente,
} from '@equitrak/shared'
import { useId, useMemo } from 'react'
import { useForm, type FieldErrors } from 'react-hook-form'
import { useActionData, useNavigation, useSubmit } from 'react-router'
import { TextAreaField, TextField } from './fields.tsx'
import { clientTypeLabels } from './format.ts'
import type { ClientActionResult } from './types.ts'
import ActionBar from '../../components/ui/ActionBar.tsx'
import Button from '../../components/ui/Button.tsx'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import FormSection, { FormSectionFull } from '../../components/ui/FormSection.tsx'

/** Los errores por campo de la API, en el formato de react-hook-form. */
function toFieldErrors(
  fieldErrors: Record<string, string> | undefined,
): FieldErrors<ValoresCliente> | undefined {
  if (!fieldErrors) return undefined
  const entries = Object.entries(fieldErrors).map(([name, message]) => [
    name,
    { type: 'server', message },
  ])
  return Object.fromEntries(entries) as FieldErrors<ValoresCliente>
}

interface ClientFormProps {
  defaultValues: ValoresCliente
  submitLabel: string
  /** Adónde lleva «Cancelar»: la lista o el detalle del cliente. */
  cancelTo: string
}

/**
 * Formulario de un cliente unido a la action de su ruta, en dos secciones: sus
 * datos y su contacto. Valida con el esquema de
 * `shared`, envía los valores ya normalizados y muestra junto a cada campo los
 * errores que devuelve la API, como un documento repetido (409).
 */
export default function ClientForm({ defaultValues, submitLabel, cancelTo }: ClientFormProps) {
  const result = useActionData<ClientActionResult>()
  const fieldErrors = result?.fieldErrors
  // react-hook-form aplica `errors` y enfoca su primer campo cada vez que cambia su referencia.
  const serverErrors = useMemo(() => toFieldErrors(fieldErrors), [fieldErrors])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresCliente, unknown, DatosCliente>({
    resolver: zodResolver(clienteSchema),
    defaultValues,
    errors: serverErrors,
  })
  const submit = useSubmit()
  const submitting = useNavigation().state === 'submitting'
  const typeErrorId = useId()

  return (
    <form
      className="clientes-form clientes-form-secciones"
      noValidate
      onSubmit={handleSubmit((values) =>
        submit(values, { method: 'post', encType: 'application/json' }),
      )}
    >
      <FormSection number={1} title="Datos del cliente">
        <TextField
          label="Nombre"
          {...register('nombre')}
          autoComplete="off"
          placeholder="Ej. Constructora Lempira…"
          error={errors.nombre?.message}
        />
        <fieldset
          className="clientes-choice"
          aria-describedby={errors.tipo ? typeErrorId : undefined}
        >
          <legend>Tipo de cliente</legend>
          {tiposCliente.map((tipo) => (
            <label key={tipo}>
              <input type="radio" value={tipo} {...register('tipo')} />
              {clientTypeLabels[tipo]}
            </label>
          ))}
          {errors.tipo?.message ? (
            <span id={typeErrorId} className="clientes-field-error">
              {errors.tipo.message}
            </span>
          ) : null}
        </fieldset>
        <TextField
          label="Documento (DNI o RTN)"
          {...register('documento')}
          autoComplete="off"
          spellCheck={false}
          placeholder="Ej. 0801-1990-12345…"
          error={errors.documento?.message}
        />
      </FormSection>
      <FormSection number={2} title="Contacto">
        <TextField
          label="Teléfono"
          {...register('telefono')}
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="Ej. 9999-0000 o +1 555 123 4567…"
          error={errors.telefono?.message}
        />
        <FormSectionFull>
          <TextAreaField
            label="Dirección"
            {...register('direccion')}
            rows={2}
            autoComplete="off"
            placeholder="Ej. Colonia Palmira, Tegucigalpa…"
            error={errors.direccion?.message}
          />
        </FormSectionFull>
      </FormSection>
      {result?.type === 'error' ? (
        <div className="clientes-message" role="alert">
          {result.message}
        </div>
      ) : null}
      <ActionBar>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Guardando…' : submitLabel}
        </Button>
        <ButtonLink variant="secondary" to={cancelTo}>
          Cancelar
        </ButtonLink>
      </ActionBar>
    </form>
  )
}
