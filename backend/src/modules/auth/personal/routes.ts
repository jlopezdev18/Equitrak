import { aprobacionSchema, cambioPersonalSchema, nuevoEmpleadoSchema } from '@equitrak/shared'
import { Router } from 'express'
import { z } from 'zod'
import type { Db } from '../../../shared/db.ts'
import { validar } from '../../../shared/errors.ts'
import { cuentaActual, requiereRol, requiereSesion } from '../middleware.ts'
import { listarPersonal } from './repository.ts'
import {
  cambiarMiembro,
  crearEmpleado,
  decidirAprobacion,
  miembroNoEncontrado,
  restablecerConContrasenaTemporal,
} from './service.ts'

/** Consulta de la lista (ADR 0011): `?estado=pendiente&pagina=&limite=`. */
const consultaSchema = z.object({
  estado: z.literal('pendiente').optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(20),
})

/** Mayor valor de una columna `integer` de PostgreSQL. */
const ID_MAXIMO = 2_147_483_647

/** El id de la URL. Uno que no puede existir responde 404, igual que uno inexistente. */
function idDeMiembro(valor: string | string[]): number {
  const id = Number(valor)
  if (typeof valor !== 'string' || !/^\d+$/.test(valor) || id < 1 || id > ID_MAXIMO) {
    throw miembroNoEncontrado()
  }
  return id
}

/** Rutas de /api/personal: solo para el admin (403 para un empleado). */
export function crearRutasPersonal(db: Db) {
  const rutas = Router()
  rutas.use(requiereSesion(db), requiereRol('admin'))

  rutas.get('/', async (req, res) => {
    const { estado, pagina, limite } = validar(consultaSchema, req.query)
    const filtros = { soloPendientes: estado === 'pendiente' }
    const { datos, total } = await listarPersonal(db, filtros, { pagina, limite })
    res.json({ datos, pagina, limite, total })
  })

  rutas.post('/', async (req, res) => {
    const datos = validar(nuevoEmpleadoSchema, req.body)
    res.status(201).json(await crearEmpleado(db, datos))
  })

  rutas.post('/:id/aprobacion', async (req, res) => {
    const id = idDeMiembro(req.params.id)
    const datos = validar(aprobacionSchema, req.body)
    res.json(await decidirAprobacion(db, id, datos))
  })

  rutas.patch('/:id', async (req, res) => {
    const id = idDeMiembro(req.params.id)
    const cambio = validar(cambioPersonalSchema, req.body)
    res.json(await cambiarMiembro(db, id, cambio, cuentaActual(res).id))
  })

  rutas.post('/:id/contrasena-temporal', async (req, res) => {
    const id = idDeMiembro(req.params.id)
    const generada = await restablecerConContrasenaTemporal(db, id, cuentaActual(res).id)
    // La respuesta trae la contraseña en claro: que ningún caché la guarde.
    res.set('Cache-Control', 'no-store').json(generada)
  })

  return rutas
}
