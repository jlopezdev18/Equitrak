import {
  formatearLempiras,
  sumarImportes,
  type DatosReserva,
  type ValoresReserva,
} from '@equitrak/shared'
import { useId } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { estimarLinea } from './estimacion.ts'

/**
 * Suma de los importes estimados de las líneas completas. Observa las líneas por
 * su cuenta, así que solo este componente se vuelve a pintar al escribir. Es una
 * región `status`: el lector de pantalla anuncia el total cuando cambia.
 */
export default function TotalEstimado({ tarifas }: { tarifas: ReadonlyMap<number, string> }) {
  const { control } = useFormContext<ValoresReserva, unknown, DatosReserva>()
  const lineas = useWatch({ control, name: 'lineas' })
  const etiquetaId = useId()
  const importes = lineas.flatMap((linea) => estimarLinea(linea, tarifas)?.importe ?? [])

  return (
    <p className="alquileres-total">
      <span id={etiquetaId}>Total estimado</span>
      <output className="alquileres-amount" aria-labelledby={etiquetaId}>
        {formatearLempiras(sumarImportes(importes))}
      </output>
    </p>
  )
}
