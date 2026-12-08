import { zodResolver } from '@hookform/resolvers/zod'
import {
  devolucionSchema,
  formatearLempiras,
  importeDeLinea,
  type DatosDevolucion,
  type LineaDeAlquiler,
  type ValoresDevolucion,
} from '@equitrak/shared'
import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useForm, useWatch, type DefaultValues, type UseFormRegisterReturn } from 'react-hook-form'
import { formatearDias } from './formato.ts'

type LineaPorDevolver = Pick<LineaDeAlquiler, 'tarifaDiaria' | 'diasDeAtraso'>

interface RegistrarDevolucionProps {
  /** Código y nombre del equipo de la línea, para nombrar el botón y el formulario. */
  equipo: string
  linea: LineaPorDevolver
  enviando: boolean
  /** Aviso del último intento de devolver esta línea, si la API lo rechazó. */
  error?: string
  onConfirmar: (datos: DatosDevolucion) => void
}

const condiciones = [
  { valor: 'buen_estado', etiqueta: 'En buen estado' },
  { valor: 'con_danos', etiqueta: 'Con daños' },
] as const

const destinoDelEquipo: Record<DatosDevolucion['condicion'], string> = {
  buen_estado: 'El equipo quedará disponible en la bodega.',
  con_danos: 'El equipo quedará en mantenimiento en la bodega.',
}

/** Sin condición elegida: quien recibe el equipo debe indicarla. */
const sinValores: DefaultValues<ValoresDevolucion> = { nota: '' }

/** Días de atraso y cargo por retraso de la línea si se devuelve hoy, según la API. */
function CargoPrevisto({ tarifaDiaria, diasDeAtraso }: LineaPorDevolver) {
  return (
    <dl className="alquileres-devolucion-cargo">
      <div>
        <dt>Días de atraso</dt>
        <dd>{diasDeAtraso > 0 ? formatearDias(diasDeAtraso) : 'Sin atraso'}</dd>
      </div>
      <div>
        <dt>Cargo por retraso</dt>
        <dd>{formatearLempiras(importeDeLinea(tarifaDiaria, diasDeAtraso))}</dd>
      </div>
    </dl>
  )
}

interface CampoProps<Nombre extends string> {
  registro: UseFormRegisterReturn<Nombre>
  error?: string
}

/** Las condiciones del equipo como botones de opción, con su error asociado al grupo. */
function CondicionDelEquipo({ registro, error }: CampoProps<'condicion'>) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <fieldset
      className="alquileres-devolucion-condicion"
      role="radiogroup"
      aria-labelledby={id}
      aria-invalid={Boolean(error) || undefined}
      aria-describedby={error ? errorId : undefined}
    >
      <legend id={id}>Condición del equipo</legend>
      {condiciones.map(({ valor, etiqueta }) => (
        <label key={valor}>
          <input type="radio" value={valor} {...registro} />
          {etiqueta}
        </label>
      ))}
      {error ? (
        <span id={errorId} className="alquileres-field-error">
          {error}
        </span>
      ) : null}
    </fieldset>
  )
}

function CampoNota({ registro, error }: CampoProps<'nota'>) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div className="alquileres-field">
      <label htmlFor={id}>Nota (opcional)</label>
      <textarea
        id={id}
        rows={2}
        maxLength={500}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? errorId : undefined}
        {...registro}
      />
      {error ? (
        <span id={errorId} className="alquileres-field-error">
          {error}
        </span>
      ) : null}
    </div>
  )
}

/**
 * «Registrar devolución» de una línea entregada. Abre un formulario con la
 * condición del equipo y una nota, y muestra antes de confirmar los días de
 * atraso y el cargo por retraso, calculados hoy por la API. Al abrir o cancelar,
 * el foco pasa a la primera condición o al botón que vuelve a aparecer.
 */
export default function RegistrarDevolucion({
  equipo,
  linea,
  enviando,
  error,
  onConfirmar,
}: RegistrarDevolucionProps) {
  const [abierto, setAbierto] = useState(false)
  const registrarRef = useRef<HTMLButtonElement>(null)
  const {
    control,
    register,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors },
  } = useForm<ValoresDevolucion, unknown, DatosDevolucion>({
    resolver: zodResolver(devolucionSchema),
    defaultValues: sinValores,
  })
  const condicion = useWatch({ control, name: 'condicion' })

  function abrir() {
    flushSync(() => setAbierto(true))
    setFocus('condicion')
  }

  function cancelar() {
    flushSync(() => setAbierto(false))
    reset(sinValores)
    registrarRef.current?.focus()
  }

  return (
    <>
      {abierto ? (
        <form
          className="alquileres-devolucion-form"
          aria-label={`Devolución de ${equipo}`}
          noValidate
          onSubmit={handleSubmit(onConfirmar)}
        >
          <CargoPrevisto {...linea} />
          <CondicionDelEquipo registro={register('condicion')} error={errors.condicion?.message} />
          {condicion ? <p className="alquileres-hint">{destinoDelEquipo[condicion]}</p> : null}
          <CampoNota registro={register('nota')} error={errors.nota?.message} />
          <div className="alquileres-actions">
            <button className="alquileres-button" type="submit" disabled={enviando}>
              {enviando ? 'Registrando…' : 'Confirmar devolución'}
            </button>
            <button
              className="alquileres-button alquileres-button-secondary"
              type="button"
              disabled={enviando}
              onClick={cancelar}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <button ref={registrarRef} className="alquileres-button" type="button" onClick={abrir}>
          Registrar devolución <span className="alquileres-visually-hidden">de {equipo}</span>
        </button>
      )}
      {error ? (
        <p className="alquileres-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  )
}
