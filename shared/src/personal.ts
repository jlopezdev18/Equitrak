import { z } from 'zod'

// Gestión del personal por el admin (docs/personal.md). El frontend envía estos
// datos desde la vista «Personal» y el backend los valida con `validar()` (ADR 0002).

export type Rol = 'admin' | 'empleado'

export type EstadoCuenta = 'pendiente' | 'aprobada'

/** Miembro del personal tal como lo lista la vista «Personal». Nunca incluye la contraseña. */
export interface MiembroPersonal {
  id: number
  nombreCompleto: string
  /** Los empleados pueden no tener correo; entran con su teléfono. */
  correo: string | null
  telefono: string
  rol: Rol
  estadoCuenta: EstadoCuenta
  /** Una cuenta rechazada o desactivada queda inactiva; nada con historial se borra (ADR 0012). */
  activo: boolean
}

/** Página de la lista del personal (ADR 0011). */
export interface PaginaPersonal {
  datos: MiembroPersonal[]
  pagina: number
  limite: number
  total: number
}

/** Aprobar o rechazar una cuenta pendiente: `POST /api/personal/:id/aprobacion`. */
export const aprobacionSchema = z.object({
  decision: z.enum(['aprobar', 'rechazar'], 'Indique si aprueba o rechaza la cuenta.'),
})

export type DatosAprobacion = z.infer<typeof aprobacionSchema>

/**
 * Desactivar o reactivar a un miembro: `PATCH /api/personal/:id`. El rol no se
 * cambia: admins y empleados son cuentas distintas (JOS-73).
 */
export const cambioPersonalSchema = z.strictObject(
  { activo: z.boolean('Indique si la cuenta queda activa.') },
  {
    error: (issue) =>
      issue.code === 'unrecognized_keys'
        ? 'Solo se puede activar o desactivar la cuenta.'
        : undefined,
  },
)

export type CambioPersonal = z.infer<typeof cambioPersonalSchema>

/**
 * Respuesta de `POST /api/personal/:id/contrasena-temporal`. La contraseña solo
 * viaja en esta respuesta: el servidor guarda su hash y no la vuelve a mostrar.
 */
export interface ContrasenaTemporalGenerada {
  miembro: MiembroPersonal
  contrasenaTemporal: string
}
