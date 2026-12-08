import {
  formatearLempiras,
  hoyEnTegucigalpa,
  type DatosReserva,
  type EquipoReservable,
  type ValoresReserva,
} from '@equitrak/shared'
import type { ChangeEvent, ReactNode } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { CampoSeleccion, CampoTexto } from './campos.tsx'
import { estimarLinea } from './estimacion.ts'
import { formatearDias } from './formato.ts'
import { useEquiposLibres } from './useEquiposLibres.ts'

interface LineaReservaProps {
  index: number
  equipos: readonly EquipoReservable[]
  /** Tarifa diaria vigente de cada equipo, por id. */
  tarifas: ReadonlyMap<number, string>
  /** Acciones de la línea, como «Quitar»; las decide el formulario. */
  children?: ReactNode
}

/** El mismo aviso que da la API (409 `EQUIPO_NO_DISPONIBLE`) si se reserva igual. */
const equipoOcupado = 'El equipo ya está reservado o entregado en esas fechas.'

/**
 * Una línea de la reserva: equipo, fechas y su importe estimado. Lee y registra
 * sus campos en el formulario que la contiene (`FormProvider`), así que los
 * errores locales y los de la API, como `lineas.1.equipoId`, aparecen aquí.
 * Con las dos fechas elegidas, solo ofrece los equipos libres en ellas. Si el
 * equipo elegido no lo está, lo conserva y avisa junto a él.
 */
export default function LineaReserva({ index, equipos, tarifas, children }: LineaReservaProps) {
  const {
    control,
    register,
    getValues,
    formState: { errors },
  } = useFormContext<ValoresReserva, unknown, DatosReserva>()
  const linea = useWatch({ control, name: `lineas.${index}` })
  const errores = errors.lineas?.[index]
  const estimacion = estimarLinea(linea, tarifas)
  const hoy = hoyEnTegucigalpa()
  const { libres, consultar } = useEquiposLibres(linea)
  const elegido = Number(linea.equipoId) || null
  const elegidoOcupado = libres !== null && elegido !== null && !libres.has(elegido)
  const opciones = libres ? equipos.filter(({ id }) => libres.has(id) || id === elegido) : equipos

  function alCambiarInicio(event: ChangeEvent<HTMLInputElement>) {
    consultar(event.target.value, getValues(`lineas.${index}.fechaFin`))
  }

  function alCambiarFin(event: ChangeEvent<HTMLInputElement>) {
    consultar(getValues(`lineas.${index}.fechaInicio`), event.target.value)
  }

  return (
    <fieldset className="alquileres-linea">
      <legend>Línea {index + 1}</legend>
      <CampoSeleccion
        label="Equipo"
        {...register(`lineas.${index}.equipoId`)}
        autoComplete="off"
        error={errores?.equipoId?.message ?? (elegidoOcupado ? equipoOcupado : undefined)}
      >
        <option value="">Elija un equipo…</option>
        {opciones.map(({ id, codigoInterno, nombre, tarifaDiaria }) => (
          <option key={id} value={id}>
            {`${codigoInterno} · ${nombre} (${formatearLempiras(tarifaDiaria)} por día)`}
          </option>
        ))}
      </CampoSeleccion>
      <CampoTexto
        label="Fecha de inicio"
        type="date"
        autoComplete="off"
        min={hoy}
        {...register(`lineas.${index}.fechaInicio`, { onChange: alCambiarInicio })}
        error={errores?.fechaInicio?.message}
      />
      <CampoTexto
        label="Fecha de fin"
        type="date"
        autoComplete="off"
        min={hoy}
        {...register(`lineas.${index}.fechaFin`, { onChange: alCambiarFin })}
        error={errores?.fechaFin?.message}
      />
      {libres?.size === 0 ? (
        <p className="alquileres-note alquileres-linea-nota">
          Ningún equipo está libre en esas fechas.
        </p>
      ) : null}
      <div className="alquileres-linea-pie">
        <p className="alquileres-linea-importe">
          {estimacion
            ? `${formatearDias(estimacion.dias)} · ${formatearLempiras(estimacion.importe)}`
            : 'Elija el equipo y las fechas para estimar el importe.'}
        </p>
        {children}
      </div>
    </fieldset>
  )
}
