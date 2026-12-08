import { clienteSchema, estadoClienteSchema } from '@equitrak/shared'
import { Router } from 'express'
import { z } from 'zod'
import type { Db } from '../../shared/db.ts'
import { validar } from '../../shared/errors.ts'
import { requiereSesion } from '../auth/index.ts'
import { listarClientes } from './repository.ts'
import {
  cambiarEstadoCliente,
  clienteNoEncontrado,
  editarCliente,
  registrarCliente,
  verCliente,
} from './service.ts'

/** Consulta de la lista (ADR 0011): `?pagina=&limite=&busqueda=&activo=`. */
const consultaSchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(20),
  busqueda: z.string().trim().optional(),
  activo: z
    .enum(['true', 'false'])
    .transform((valor) => valor === 'true')
    .optional(),
})

/** El id de la URL. Uno que no es un entero positivo no puede existir: 404. */
function idDe(valor: string): number {
  const id = Number(valor)
  if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) throw clienteNoEncontrado()
  return id
}

/** Rutas de clientes: cualquier miembro del personal con sesión los gestiona. */
export function crearRutasClientes(db: Db) {
  const rutas = Router()
  rutas.use(requiereSesion(db))

  rutas.get('/', async (req, res) => {
    const { pagina, limite, ...filtros } = validar(consultaSchema, req.query)
    const { datos, total } = await listarClientes(db, filtros, { pagina, limite })
    res.json({ datos, pagina, limite, total })
  })

  rutas.post('/', async (req, res) => {
    const datos = validar(clienteSchema, req.body)
    res.status(201).json(await registrarCliente(db, datos))
  })

  rutas.get('/:id', async (req, res) => {
    res.json(await verCliente(db, idDe(req.params.id)))
  })

  rutas.put('/:id', async (req, res) => {
    const id = idDe(req.params.id)
    const datos = validar(clienteSchema, req.body)
    res.json(await editarCliente(db, id, datos))
  })

  rutas.put('/:id/activo', async (req, res) => {
    const id = idDe(req.params.id)
    const { activo } = validar(estadoClienteSchema, req.body)
    res.json(await cambiarEstadoCliente(db, id, activo))
  })

  return rutas
}
