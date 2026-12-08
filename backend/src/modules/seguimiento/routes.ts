import { bajaSchema, reactivacionSchema, ubicacionSchema } from '@equitrak/shared'
import { Router, type Request } from 'express'
import { z } from 'zod'
import type { Db } from '../../shared/db.ts'
import { validar } from '../../shared/errors.ts'
import { cuentaActual, requiereRol, requiereSesion } from '../auth/index.ts'
import {
  actualizarUbicacion,
  darDeBaja,
  equipoNoEncontrado,
  reactivar,
  verHistorial,
} from './service.ts'

/** Mayor valor de una columna `integer` de PostgreSQL. */
const ID_MAXIMO = 2_147_483_647

/** Página del historial (ADR 0011): `?pagina=&limite=`. */
const paginacionSchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(20),
})

/** Petición a una ruta con el id del equipo. */
type ConId = Request<{ id: string }>

/** El id del equipo en la URL. Uno que no es un entero positivo no puede existir: 404. */
function idDe(valor: string): number {
  const id = Number(valor)
  if (!/^\d+$/.test(valor) || id < 1 || id > ID_MAXIMO) throw equipoNoEncontrado()
  return id
}

/**
 * Rutas de seguimiento bajo /api/equipos/:id: el historial de estado y la
 * ubicación declarada, para todo el personal con sesión, y la baja y la
 * reactivación, solo para el admin (403 para un empleado). Se montan antes que
 * las de catálogo y exigen la sesión en cada ruta, no con `use`, para que las
 * demás peticiones a /api/equipos pasen a catálogo sin comprobarla dos veces.
 */
export function crearRutasSeguimiento(db: Db) {
  const rutas = Router()
  const sesion = requiereSesion(db)
  const admin = requiereRol('admin')

  rutas.get('/:id/historial', sesion, async (req: ConId, res) => {
    const id = idDe(req.params.id)
    const paginacion = validar(paginacionSchema, req.query)
    const { datos, total } = await verHistorial(db, id, paginacion)
    res.json({ datos, ...paginacion, total })
  })

  rutas.put('/:id/ubicacion', sesion, async (req: ConId, res) => {
    const id = idDe(req.params.id)
    const datos = validar(ubicacionSchema, req.body)
    res.json(await actualizarUbicacion(db, id, datos, cuentaActual(res).id))
  })

  rutas.post('/:id/baja', sesion, admin, async (req: ConId, res) => {
    const id = idDe(req.params.id)
    const datos = validar(bajaSchema, req.body)
    res.json(await darDeBaja(db, id, datos, cuentaActual(res).id))
  })

  rutas.post('/:id/reactivacion', sesion, admin, async (req: ConId, res) => {
    const id = idDe(req.params.id)
    // La nota es opcional: una petición sin cuerpo también reactiva.
    const datos = validar(reactivacionSchema, req.body ?? {})
    res.json(await reactivar(db, id, datos, cuentaActual(res).id))
  })

  return rutas
}
