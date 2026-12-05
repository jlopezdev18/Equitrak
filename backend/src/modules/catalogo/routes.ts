import { categoriaSchema } from '@equitrak/shared'
import { Router } from 'express'
import type { Db } from '../../shared/db.ts'
import { validar } from '../../shared/errors.ts'
import { requiereRol, requiereSesion } from '../auth/index.ts'
import {
  categoriaNoEncontrada,
  crearCategoria,
  eliminarCategoria,
  listarCategorias,
  renombrarCategoria,
} from './service.ts'

/** Mayor valor de una columna `integer` de PostgreSQL. */
const ID_MAXIMO = 2_147_483_647

/** El id de la URL como número. Uno que no puede existir responde 404, igual que uno borrado. */
function idDeCategoria(valor: string | string[]): number {
  const id = Number(valor)
  if (typeof valor !== 'string' || !/^\d+$/.test(valor) || id < 1 || id > ID_MAXIMO) {
    throw categoriaNoEncontrada()
  }
  return id
}

/**
 * Rutas de /api/categorias. Todo el personal con sesión ve la lista; solo el
 * admin crea, renombra y elimina (403 para un empleado).
 */
export function crearRutasCategorias(db: Db) {
  const rutas = Router()
  rutas.use(requiereSesion(db))

  rutas.get('/', async (_req, res) => {
    res.json(await listarCategorias(db))
  })

  rutas.post('/', requiereRol('admin'), async (req, res) => {
    const datos = validar(categoriaSchema, req.body)
    res.status(201).json(await crearCategoria(db, datos))
  })

  rutas.patch('/:id', requiereRol('admin'), async (req, res) => {
    const id = idDeCategoria(req.params.id)
    const datos = validar(categoriaSchema, req.body)
    res.json(await renombrarCategoria(db, id, datos))
  })

  rutas.delete('/:id', requiereRol('admin'), async (req, res) => {
    await eliminarCategoria(db, idDeCategoria(req.params.id))
    res.status(204).end()
  })

  return rutas
}
