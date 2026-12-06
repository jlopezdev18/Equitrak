import { z } from 'zod'

// Reglas del catálogo (docs/catalogo.md). El frontend las usa con react-hook-form
// y el backend con `validar()` (ADR 0002). Validan sin transformar: el backend
// quita los espacios externos al guardar.

const LONGITUD_MAXIMA = 60

const mensajes = {
  nombre: 'Por favor, ingrese el nombre de la categoría.',
  longitud: `El nombre debe tener como máximo ${LONGITUD_MAXIMA} caracteres.`,
}

/** Datos para crear o renombrar una categoría. */
export const categoriaSchema = z.object({
  nombre: z
    .string()
    .refine((valor) => valor.trim() !== '', mensajes.nombre)
    .refine((valor) => valor.trim().length <= LONGITUD_MAXIMA, mensajes.longitud),
})

export type DatosCategoria = z.infer<typeof categoriaSchema>

/** Categoría como la devuelve GET /api/categorias, con cuántos equipos agrupa. */
export interface Categoria {
  id: number
  nombre: string
  equipos: number
}
