import { zodResolver } from '@hookform/resolvers/zod'
import {
  reservaSchema,
  type DatosReserva,
  type OpcionesReserva,
  type ValoresReserva,
} from '@equitrak/shared'
import { Plus } from 'lucide-react'
import { useMemo } from 'react'
import { FormProvider, useFieldArray, useForm } from 'react-hook-form'
import { useActionData, useNavigation, useSubmit } from 'react-router'
import type { ClientActionResult } from '../clientes/types.ts'
import { CampoSeleccion, CampoTexto } from './campos.tsx'
import { aErroresDelFormulario } from './errores-del-servidor.ts'
import LineaReserva from './LineaReserva.tsx'
import ResumenDeReserva from './ResumenDeReserva.tsx'
import ActionBar from '../../components/ui/ActionBar.tsx'
import Button from '../../components/ui/Button.tsx'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import FormSection from '../../components/ui/FormSection.tsx'
import VisuallyHidden from '../../components/ui/VisuallyHidden.tsx'

const lineaVacia: ValoresReserva['lineas'][number] = { equipoId: '', fechaInicio: '', fechaFin: '' }

const reservaVacia: ValoresReserva = { clienteId: '', obra: '', lineas: [lineaVacia] }

/**
 * Formulario de reserva unido a la action de su ruta: cliente, obra y una o más
 * líneas (`useFieldArray`), en dos secciones. Valida con el esquema de `shared`,
 * resume al lado el total estimado con la tarifa vigente y, si la API rechaza
 * una línea (409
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
        className="alquileres-form alquileres-form-reserva"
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
        <div className="alquileres-reserva">
          <div className="alquileres-reserva-secciones">
            <FormSection number={1} title="Cliente y obra">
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
            </FormSection>
            <FormSection number={2} title="Equipos y fechas" columns={1}>
              <div className="alquileres-lineas">
                {fields.map((field, index) => (
                  <LineaReserva key={field.id} index={index} equipos={equipos} tarifas={tarifas}>
                    {fields.length > 1 ? (
                      <Button variant="secondary" type="button" onClick={() => remove(index)}>
                        Quitar <VisuallyHidden>la línea {index + 1}</VisuallyHidden>
                      </Button>
                    ) : null}
                  </LineaReserva>
                ))}
                {erroresDeLineas ? (
                  <p className="alquileres-field-error">{erroresDeLineas}</p>
                ) : null}
                <Button
                  className="alquileres-anadir"
                  variant="secondary"
                  type="button"
                  onClick={() => append(lineaVacia)}
                >
                  <Plus aria-hidden="true" />
                  Añadir equipo
                </Button>
              </div>
            </FormSection>
          </div>
          <ResumenDeReserva equipos={equipos} tarifas={tarifas} />
        </div>
        {result?.type === 'error' ? (
          <div className="alquileres-message" role="alert">
            {result.message}
          </div>
        ) : null}
        <ActionBar>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Reservando…' : 'Reservar'}
          </Button>
          <ButtonLink variant="secondary" to="/alquileres">
            Cancelar
          </ButtonLink>
        </ActionBar>
      </form>
    </FormProvider>
  )
}
