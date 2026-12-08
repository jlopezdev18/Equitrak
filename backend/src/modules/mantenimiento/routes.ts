import { aperturaOrdenSchema, cierreOrdenSchema } from '@equitrak/shared'
import { Router } from 'express'
import type { Db } from '../../shared/db.ts'
import { validar } from '../../shared/errors.ts'
import { cuentaActual, requiereSesion } from '../auth/index.ts'
import { abrirOrden } from './apertura.ts'
import { cerrarOrden } from './cierre.ts'
import {
  consultaOrdenesSchema,
  listarOrdenes,
  opcionesDeOrden,
  ordenNoEncontrada,
  verOrden,
} from './ordenes.ts'

/** Mayor valor de una columna `integer` de PostgreSQL. */
const ID_MAXIMO = 2_147_483_647

/** El id de la orden en la URL. Uno que no es un entero positivo no puede existir: 404. */
function idDe(valor: string): number {
  const id = Number(valor)
  if (!/^\d+$/.test(valor) || id < 1 || id > ID_MAXIMO) throw ordenNoEncontrada()
  return id
}

/**
 * Rutas de /api/ordenes-mantenimiento: cualquier miembro del personal con sesión
 * abre, cierra y consulta las órdenes, como registra entregas y actualiza la
 * ubicación. Solo la baja y la reactivación de un equipo son del admin.
 */
export function crearRutasMantenimiento(db: Db) {
  const rutas = Router()
  rutas.use(requiereSesion(db))

  rutas.get('/', async (req, res) => {
    res.json(await listarOrdenes(db, validar(consultaOrdenesSchema, req.query)))
  })

  // Antes de /:id, que la tomaría por un id.
  rutas.get('/opciones', async (_req, res) => {
    res.json(await opcionesDeOrden(db))
  })

  rutas.post('/', async (req, res) => {
    const datos = validar(aperturaOrdenSchema, req.body)
    res.status(201).json(await abrirOrden(db, datos, cuentaActual(res).id))
  })

  rutas.get('/:id', async (req, res) => {
    res.json(await verOrden(db, idDe(req.params.id)))
  })

  rutas.post('/:id/cierre', async (req, res) => {
    const id = idDe(req.params.id)
    const datos = validar(cierreOrdenSchema, req.body)
    res.json(await cerrarOrden(db, id, datos, cuentaActual(res).id))
  })

  return rutas
}
