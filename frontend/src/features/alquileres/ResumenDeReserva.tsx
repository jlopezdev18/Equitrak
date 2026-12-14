import {
  formatearLempiras,
  sumarImportes,
  type DatosReserva,
  type EquipoReservable,
  type ValoresReserva,
} from '@equitrak/shared'
import { useId, useMemo } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { estimarLinea } from './estimacion.ts'
import { formatearDias } from './formato.ts'

interface ResumenDeReservaProps {
  equipos: readonly EquipoReservable[]
  /** Tarifa diaria vigente de cada equipo, por id. */
  tarifas: ReadonlyMap<number, string>
}

/**
 * Resumen al lado del formulario de reserva: el importe estimado de cada línea
 * completa y su suma. Observa las líneas por su cuenta, así que solo este
 * componente se vuelve a pintar al escribir. El total es una región `status`:
 * el lector de pantalla lo anuncia cuando cambia.
 */
export default function ResumenDeReserva({ equipos, tarifas }: ResumenDeReservaProps) {
  const { control } = useFormContext<ValoresReserva, unknown, DatosReserva>()
  const lineas = useWatch({ control, name: 'lineas' })
  const headingId = useId()
  const totalId = useId()
  const nombres = useMemo(
    () =>
      new Map(equipos.map(({ id, codigoInterno, nombre }) => [id, `${codigoInterno} · ${nombre}`])),
    [equipos],
  )
  const estimadas = lineas.flatMap((linea, index) => {
    const estimacion = estimarLinea(linea, tarifas)
    return estimacion ? [{ index, equipo: nombres.get(Number(linea.equipoId)), ...estimacion }] : []
  })

  return (
    <aside className="alquileres-resumen" aria-labelledby={headingId}>
      <h2 id={headingId}>Resumen</h2>
      {estimadas.length === 0 ? (
        <p className="alquileres-resumen-vacio">
          Elija el equipo y las fechas para estimar el total.
        </p>
      ) : (
        <ul className="alquileres-resumen-lineas">
          {/* Solo se muestran: el índice basta como clave porque las filas no guardan estado. */}
          {estimadas.map(({ index, equipo, dias, importe }) => (
            <li key={index}>
              <span className="alquileres-resumen-equipo">{equipo}</span>
              <span>{formatearDias(dias)}</span>
              <span className="alquileres-resumen-importe">{formatearLempiras(importe)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="alquileres-total">
        <span id={totalId}>Total estimado</span>
        <output className="alquileres-amount" aria-labelledby={totalId}>
          {formatearLempiras(sumarImportes(estimadas.map(({ importe }) => importe)))}
        </output>
      </p>
      <p className="alquileres-resumen-nota">
        Se calcula con la tarifa vigente de cada equipo. La factura se emite al devolver el último.
      </p>
    </aside>
  )
}
