import { zodResolver } from '@hookform/resolvers/zod'
import {
  bajaSchema,
  reactivacionSchema,
  type DatosBaja,
  type DatosReactivacion,
  type EstadoFisico,
  type ValoresBaja,
  type ValoresReactivacion,
} from '@equitrak/shared'
import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { useForm } from 'react-hook-form'
import { useFetcher, type FetcherWithComponents } from 'react-router'
import type { ClientActionResult } from '../../clientes/types.ts'
import { CampoTexto } from './campos.tsx'
import { toFieldErrors } from './errores-del-servidor.ts'

type Fetcher = FetcherWithComponents<ClientActionResult>

interface FormularioProps {
  /** Fetcher de la sección: su resultado sobrevive al cambio de formulario. */
  fetcher: Fetcher
  /** Ruta de la action que recibe el envío. */
  action: string
  labelledBy: string
}

/** Los errores por campo del último envío, en el formato de react-hook-form. */
function useErroresDelServidor<T extends ValoresBaja | ValoresReactivacion>(fetcher: Fetcher) {
  const fieldErrors = fetcher.data?.fieldErrors
  // react-hook-form aplica `errors` y enfoca su primer campo cada vez que cambia su referencia.
  return useMemo(() => toFieldErrors<T>(fieldErrors), [fieldErrors])
}

/** Aviso del último envío que la API rechazó o que no llegó al servidor. */
function AvisoDeError({ fetcher }: { fetcher: Fetcher }) {
  const result = fetcher.data
  if (result?.type !== 'error') return null
  return (
    <div className="equipos-message" role="alert">
      {result.message}
    </div>
  )
}

interface BajaFormProps extends FormularioProps {
  nombre: string
}

/**
 * Baja de un equipo disponible, alquilado o en mantenimiento. Pide el motivo, que
 * queda como nota en el historial, y una confirmación antes de enviarla: el
 * primer envío válido solo muestra el aviso con «Confirmar baja» y «Cancelar».
 */
function BajaForm({ fetcher, action, labelledBy, nombre }: BajaFormProps) {
  const [confirmando, setConfirmando] = useState(false)
  const confirmarRef = useRef<HTMLButtonElement>(null)
  const darDeBajaRef = useRef<HTMLButtonElement>(null)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresBaja, unknown, DatosBaja>({
    resolver: zodResolver(bajaSchema),
    defaultValues: { motivo: '' },
    errors: useErroresDelServidor<ValoresBaja>(fetcher),
  })
  const submitting = fetcher.state !== 'idle'

  /** Cambia entre el botón «Dar de baja» y la confirmación, y lleva el foco al botón que aparece. */
  function mostrarConfirmacion(visible: boolean) {
    flushSync(() => setConfirmando(visible))
    const boton = visible ? confirmarRef : darDeBajaRef
    boton.current?.focus()
  }

  /** El primer envío válido pide la confirmación; el segundo envía la baja. */
  function enviar(event: FormEvent<HTMLFormElement>) {
    return handleSubmit((values) => {
      if (!confirmando) return mostrarConfirmacion(true)
      return fetcher.submit(values, { method: 'post', action, encType: 'application/json' })
    })(event)
  }

  return (
    <form className="equipos-form" aria-labelledby={labelledBy} noValidate onSubmit={enviar}>
      <p className="equipos-hint">
        El equipo pasa a fuera de servicio: deja de poder alquilarse, pero conserva su historial.
        Solo un admin puede reactivarlo.
      </p>
      <CampoTexto
        label="Motivo de la baja"
        {...register('motivo')}
        autoComplete="off"
        placeholder="Ej. Motor fundido, no se puede reparar…"
        error={errors.motivo?.message}
      />
      <AvisoDeError fetcher={fetcher} />
      {confirmando ? (
        <div className="equipos-confirm" role="group" aria-label="Confirmar la baja">
          <p>{`${nombre} pasará a fuera de servicio y dejará de poder alquilarse.`}</p>
          <div className="equipos-actions">
            <button
              ref={confirmarRef}
              className="equipos-button equipos-button-danger"
              type="submit"
              disabled={submitting}
            >
              {submitting ? 'Dando de baja…' : 'Confirmar baja'}
            </button>
            <button
              className="equipos-button equipos-button-secondary"
              type="button"
              disabled={submitting}
              onClick={() => mostrarConfirmacion(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="equipos-actions">
          <button ref={darDeBajaRef} className="equipos-button equipos-button-danger" type="submit">
            Dar de baja
          </button>
        </div>
      )}
    </form>
  )
}

/** Reactivación de un equipo fuera de servicio, que vuelve disponible a la bodega. */
function ReactivacionForm({ fetcher, action, labelledBy }: FormularioProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresReactivacion, unknown, DatosReactivacion>({
    resolver: zodResolver(reactivacionSchema),
    defaultValues: { nota: '' },
    errors: useErroresDelServidor<ValoresReactivacion>(fetcher),
  })
  const submitting = fetcher.state !== 'idle'

  return (
    <form
      className="equipos-form"
      aria-labelledby={labelledBy}
      noValidate
      onSubmit={handleSubmit((values) =>
        fetcher.submit(values, { method: 'post', action, encType: 'application/json' }),
      )}
    >
      <p className="equipos-hint">El equipo vuelve a estar disponible en la bodega.</p>
      <CampoTexto
        label="Nota de la reactivación (opcional)"
        {...register('nota')}
        autoComplete="off"
        placeholder="Ej. Motor reparado…"
        error={errors.nota?.message}
      />
      <AvisoDeError fetcher={fetcher} />
      <div className="equipos-actions">
        <button className="equipos-button" type="submit" disabled={submitting}>
          {submitting ? 'Reactivando…' : 'Reactivar'}
        </button>
      </div>
    </form>
  )
}

interface BajaYReactivacionProps {
  equipoId: number
  nombre: string
  estadoFisico: EstadoFisico
}

/**
 * Sección del detalle, solo para el admin, con la acción que corresponde al
 * estado: dar de baja o reactivar. La sección tiene el fetcher y la región viva,
 * así que el aviso sigue anunciándose cuando el estado cambia y un formulario
 * da paso al otro.
 */
export default function BajaYReactivacion({
  equipoId,
  nombre,
  estadoFisico,
}: BajaYReactivacionProps) {
  const fetcher = useFetcher<ClientActionResult>()
  const headingId = useId()
  const result = fetcher.data
  const fueraDeServicio = estadoFisico === 'fuera_de_servicio'

  return (
    <section className="equipos-section" aria-labelledby={headingId}>
      <h2 id={headingId}>{fueraDeServicio ? 'Reactivar equipo' : 'Dar de baja'}</h2>
      {fueraDeServicio ? (
        <ReactivacionForm
          fetcher={fetcher}
          action={`/equipos/${equipoId}/reactivacion`}
          labelledBy={headingId}
        />
      ) : (
        <BajaForm
          fetcher={fetcher}
          action={`/equipos/${equipoId}/baja`}
          labelledBy={headingId}
          nombre={nombre}
        />
      )}
      <p className="equipos-status" role="status">
        {result?.type === 'success' ? result.message : null}
      </p>
    </section>
  )
}
