import { equipoSchema, estadosMostrados } from '@equitrak/shared'
import { Router } from 'express'
import { z } from 'zod'
import type { Db } from '../../../shared/db.ts'
import { validar } from '../../../shared/errors.ts'
import { cuentaActual, requiereSesion } from '../../auth/index.ts'
import {
  buscarEquipos,
  darDeAltaEquipo,
  editarEquipo,
  equipoNoEncontrado,
  verEquipo,
  type Dependencias,
} from './service.ts'

/** Mayor valor de una columna `integer` de PostgreSQL. */
const ID_MAXIMO = 2_147_483_647

/** Consulta de la lista (ADR 0011): `?pagina=&limite=&busqueda=&categoria=&estado=`. */
const consultaSchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(20),
  busqueda: z.string().trim().optional(),
  categoria: z.coerce.number().int().min(1).max(ID_MAXIMO).optional(),
  estado: z.enum(estadosMostrados).optional(),
})

/** El id de la URL. Uno que no es un entero positivo no puede existir: 404. */
function idDe(valor: string): number {
  const id = Number(valor)
  if (!/^\d+$/.test(valor) || id < 1 || id > ID_MAXIMO) throw equipoNoEncontrado()
  return id
}

/**
 * Rutas de /api/equipos. Todo el personal con sesión lista, da de alta y edita
 * equipos; solo el admin cambia la tarifa diaria.
 */
export function crearRutasEquipos(db: Db, dependencias: Dependencias) {
  const rutas = Router()
  rutas.use(requiereSesion(db))

  rutas.get('/', async (req, res) => {
    const { pagina, limite, categoria, ...filtros } = validar(consultaSchema, req.query)
    const { datos, total } = await buscarEquipos(
      db,
      dependencias,
      { ...filtros, categoriaId: categoria },
      { pagina, limite },
    )
    res.json({ datos, pagina, limite, total })
  })

  rutas.post('/', async (req, res) => {
    const datos = validar(equipoSchema, req.body)
    const equipo = await darDeAltaEquipo(db, dependencias, datos, cuentaActual(res).id)
    res.status(201).json(equipo)
  })

  rutas.get('/:id', async (req, res) => {
    res.json(await verEquipo(db, dependencias, idDe(req.params.id)))
  })

  rutas.put('/:id', async (req, res) => {
    const id = idDe(req.params.id)
    const datos = validar(equipoSchema, req.body)
    res.json(await editarEquipo(db, dependencias, id, datos, cuentaActual(res).rol))
  })

  return rutas
}
