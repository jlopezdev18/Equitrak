import {
  formatearLempiras,
  hoyEnTegucigalpa,
  type DatosReserva,
  type EquipoReservable,
  type ValoresReserva,
} from '@equitrak/shared'
import type { ReactNode } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { CampoSeleccion, CampoTexto } from './campos.tsx'
import { estimarLinea } from './estimacion.ts'
import { formatearDias } from './formato.ts'

interface LineaReservaProps {
  index: number
  equipos: readonly EquipoReservable[]
  /** Tarifa diaria vigente de cada equipo, por id. */
  tarifas: ReadonlyMap<number, string>
  /** Acciones de la línea, como «Quitar»; las decide el formulario. */
  children?: ReactNode
}

/**
 * Una línea de la reserva: equipo, fechas y su importe estimado. Lee y registra
 * sus campos en el formulario que la contiene (`FormProvider`), así que los
 * errores locales y los de la API, como `lineas.1.equipoId`, aparecen aquí.
 */
export default function LineaReserva({ index, equipos, tarifas, children }: LineaReservaProps) {
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<ValoresReserva, unknown, DatosReserva>()
  const linea = useWatch({ control, name: `lineas.${index}` })
  const errores = errors.lineas?.[index]
  const estimacion = estimarLinea(linea, tarifas)
  const hoy = hoyEnTegucigalpa()

  return (
    <fieldset className="alquileres-linea">
      <legend>Línea {index + 1}</legend>
      <CampoSeleccion
        label="Equipo"
        {...register(`lineas.${index}.equipoId`)}
        autoComplete="off"
        error={errores?.equipoId?.message}
      >
        <option value="">Elija un equipo…</option>
        {equipos.map(({ id, codigoInterno, nombre, tarifaDiaria }) => (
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
        {...register(`lineas.${index}.fechaInicio`)}
        error={errores?.fechaInicio?.message}
      />
      <CampoTexto
        label="Fecha de fin"
        type="date"
        autoComplete="off"
        min={hoy}
        {...register(`lineas.${index}.fechaFin`)}
        error={errores?.fechaFin?.message}
      />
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
