import { zodResolver } from '@hookform/resolvers/zod'
import {
  reservaSchema,
  type DatosReserva,
  type OpcionesReserva,
  type ValoresReserva,
} from '@equitrak/shared'
import { useMemo } from 'react'
import { FormProvider, useFieldArray, useForm } from 'react-hook-form'
import { Link, useActionData, useNavigation, useSubmit } from 'react-router'
import type { ClientActionResult } from '../clientes/types.ts'
import { CampoSeleccion, CampoTexto } from './campos.tsx'
import { aErroresDelFormulario } from './errores-del-servidor.ts'
import LineaReserva from './LineaReserva.tsx'
import TotalEstimado from './TotalEstimado.tsx'

const lineaVacia: ValoresReserva['lineas'][number] = { equipoId: '', fechaInicio: '', fechaFin: '' }

const reservaVacia: ValoresReserva = { clienteId: '', obra: '', lineas: [lineaVacia] }

/**
 * Formulario de reserva unido a la action de su ruta: cliente, obra y una o más
 * líneas (`useFieldArray`). Valida con el esquema de `shared`, muestra el total
 * estimado con la tarifa vigente y, si la API rechaza una línea (409
 * `EQUIPO_NO_DISPONIBLE`), muestra el error junto a ella y le pasa el foco.
 */
export default function ReservaForm({ clientes, equipos }: OpcionesReserva) {
  const result = useActionData<ClientActionResult>()
  const fieldErrors = result?.fieldErrors
  // react-hook-form aplica `errors` y enfoca su primer campo cada vez que cambia su referencia.
  const serverErrors = useMemo(
    () => aErroresDelFormulario<ValoresReserva>(fieldErrors),
    [fieldErrors],
  )
  const form = useForm<ValoresReserva, unknown, DatosReserva>({
    resolver: zodResolver(reservaSchema),
    defaultValues: reservaVacia,
    errors: serverErrors,
  })
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = form
  const { fields, append, remove } = useFieldArray({ control, name: 'lineas' })
  const tarifas = useMemo(
    () => new Map(equipos.map(({ id, tarifaDiaria }) => [id, tarifaDiaria])),
    [equipos],
  )
  const submit = useSubmit()
  const submitting = useNavigation().state === 'submitting'
  const erroresDeLineas = errors.lineas?.message ?? errors.lineas?.root?.message

  return (
    <FormProvider {...form}>
      <form
        className="alquileres-form"
        noValidate
        onSubmit={handleSubmit((values) =>
          submit(values, { method: 'post', encType: 'application/json' }),
        )}
      >
        {clientes.length === 0 ? (
          <p className="alquileres-note">
            No hay clientes activos. Registre o reactive un cliente para poder reservar.
          </p>
        ) : null}
        {equipos.length === 0 ? (
          <p className="alquileres-note">
            No hay equipos que se puedan reservar. Registre un equipo o reactive uno fuera de
            servicio.
          </p>
        ) : null}
        <CampoSeleccion
          label="Cliente"
          {...register('clienteId')}
          autoComplete="off"
          error={errors.clienteId?.message}
        >
          <option value="">Elija un cliente…</option>
          {clientes.map(({ id, nombre, documento }) => (
            <option key={id} value={id}>
              {`${nombre} (${documento})`}
            </option>
          ))}
        </CampoSeleccion>
        <CampoTexto
          label="Obra"
          {...register('obra')}
          autoComplete="off"
          placeholder="Ej. Residencial Los Pinos…"
          error={errors.obra?.message}
        />
        <div className="alquileres-lineas">
          {fields.map((field, index) => (
            <LineaReserva key={field.id} index={index} equipos={equipos} tarifas={tarifas}>
              {fields.length > 1 ? (
                <button
                  className="alquileres-button alquileres-button-secondary"
                  type="button"
                  onClick={() => remove(index)}
                >
                  Quitar <span className="alquileres-visually-hidden">la línea {index + 1}</span>
                </button>
              ) : null}
            </LineaReserva>
          ))}
          {erroresDeLineas ? <p className="alquileres-field-error">{erroresDeLineas}</p> : null}
          <button
            className="alquileres-button alquileres-button-secondary"
            type="button"
            onClick={() => append(lineaVacia)}
          >
            Añadir equipo
          </button>
        </div>
        <TotalEstimado tarifas={tarifas} />
        {result?.type === 'error' ? (
          <div className="alquileres-message" role="alert">
            {result.message}
          </div>
        ) : null}
        <div className="alquileres-actions">
          <button className="alquileres-button" type="submit" disabled={submitting}>
            {submitting ? 'Reservando…' : 'Reservar'}
          </button>
          <Link className="alquileres-button alquileres-button-secondary" to="/alquileres">
            Cancelar
          </Link>
        </div>
      </form>
    </FormProvider>
  )
}
