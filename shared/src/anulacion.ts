import { z } from 'zod'

// Anulación de una factura (docs/facturacion.md, JOS-57): solo el admin la
// anula, con un motivo. La factura conserva su número y sus datos, pero deja de
// contar en los ingresos. El frontend usa estas reglas con react-hook-form y el
// backend con `validar()` (ADR 0002).

const mensajes = {
  motivo: 'Por favor, indique el motivo de la anulación.',
  motivoLargo: 'El motivo debe tener como máximo 500 caracteres.',
}

/** Anulación de una factura (solo admin): el motivo es obligatorio. */
export const anulacionSchema = z.object({
  motivo: z.string(mensajes.motivo).trim().min(1, mensajes.motivo).max(500, mensajes.motivoLargo),
})

/** Valores del formulario tal como se escriben. */
export type ValoresAnulacion = z.input<typeof anulacionSchema>

/** Datos ya normalizados que recibe POST /api/facturas/:id/anulacion. */
export type DatosAnulacion = z.output<typeof anulacionSchema>

/** Anulación de una factura, como la muestra su detalle. */
export interface AnulacionDeFactura {
  /** Fecha ISO en que se anuló. */
  fecha: string
  motivo: string
  /** Nombre del admin que la anuló. */
  anuladaPor: string
}
