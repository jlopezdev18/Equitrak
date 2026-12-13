import { zodResolver } from '@hookform/resolvers/zod'
import {
  equipoSchema,
  type Categoria,
  type DatosEquipo,
  type ValoresEquipo,
} from '@equitrak/shared'
import { useMemo } from 'react'
import { useForm, type FieldErrors } from 'react-hook-form'
import { useActionData, useNavigation, useSubmit } from 'react-router'
import type { ClientActionResult } from '../../clientes/types.ts'
import { CampoSeleccion, CampoTexto } from './campos.tsx'
import Button from '../../../components/ui/Button.tsx'
import ButtonLink from '../../../components/ui/ButtonLink.tsx'

/** Los errores por campo de la API, en el formato de react-hook-form. */
function toFieldErrors(
  fieldErrors: Record<string, string> | undefined,
): FieldErrors<ValoresEquipo> | undefined {
  if (!fieldErrors) return undefined
  const entries = Object.entries(fieldErrors).map(([name, message]) => [
    name,
    { type: 'server', message },
  ])
  return Object.fromEntries(entries) as FieldErrors<ValoresEquipo>
}

interface EquipoFormProps {
  defaultValues: ValoresEquipo
  categorias: Categoria[]
  submitLabel: string
  /** Adónde lleva «Cancelar»: la lista o el detalle del equipo. */
  cancelTo: string
  /**
   * Por qué la tarifa diaria no se puede cambiar. Si se indica, el campo queda de
   * solo lectura con esta nota; el formulario envía la tarifa que ya tenía.
   */
  tarifaBloqueada?: string
}

/**
 * Formulario de un equipo unido a la action de su ruta. Valida con el esquema de
 * `shared`, envía los valores ya normalizados y muestra junto a cada campo los
 * errores que devuelve la API, como un código interno repetido (409).
 */
export default function EquipoForm({
  defaultValues,
  categorias,
  submitLabel,
  cancelTo,
  tarifaBloqueada,
}: EquipoFormProps) {
  const result = useActionData<ClientActionResult>()
  const fieldErrors = result?.fieldErrors
  // react-hook-form aplica `errors` y enfoca su primer campo cada vez que cambia su referencia.
  const serverErrors = useMemo(() => toFieldErrors(fieldErrors), [fieldErrors])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresEquipo, unknown, DatosEquipo>({
    resolver: zodResolver(equipoSchema),
    defaultValues,
    errors: serverErrors,
  })
  const submit = useSubmit()
  const submitting = useNavigation().state === 'submitting'

  return (
    <form
      className="equipos-form"
      noValidate
      onSubmit={handleSubmit((values) =>
        submit(values, { method: 'post', encType: 'application/json' }),
      )}
    >
      {categorias.length === 0 ? (
        <p className="equipos-note">
          Aún no hay categorías. Un admin debe crearlas antes de registrar equipos.
        </p>
      ) : null}
      <CampoSeleccion
        label="Categoría"
        {...register('categoriaId')}
        error={errors.categoriaId?.message}
      >
        <option value="">Elija una categoría…</option>
        {categorias.map(({ id, nombre }) => (
          <option key={id} value={id}>
            {nombre}
          </option>
        ))}
      </CampoSeleccion>
      <CampoTexto
        label="Código interno"
        {...register('codigoInterno')}
        autoComplete="off"
        spellCheck={false}
        placeholder="Ej. EXC-001…"
        error={errors.codigoInterno?.message}
      />
      <CampoTexto
        label="Número de serie"
        {...register('numeroSerie')}
        autoComplete="off"
        spellCheck={false}
        placeholder="Ej. CAT0320D2001…"
        error={errors.numeroSerie?.message}
      />
      <CampoTexto
        label="Nombre"
        {...register('nombre')}
        autoComplete="off"
        placeholder="Ej. Excavadora CAT 320…"
        error={errors.nombre?.message}
      />
      <CampoTexto
        label="Tarifa diaria (L)"
        {...register('tarifaDiaria')}
        inputMode="decimal"
        autoComplete="off"
        placeholder="Ej. 1500.00…"
        readOnly={tarifaBloqueada !== undefined}
        nota={tarifaBloqueada}
        error={errors.tarifaDiaria?.message}
      />
      {result?.type === 'error' ? (
        <div className="equipos-message" role="alert">
          {result.message}
        </div>
      ) : null}
      <div className="equipos-actions">
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Guardando…' : submitLabel}
        </Button>
        <ButtonLink variant="secondary" to={cancelTo}>
          Cancelar
        </ButtonLink>
      </div>
    </form>
  )
}
