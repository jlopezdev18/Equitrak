import { devolucionSchema, reservaSchema } from '@equitrak/shared'
import { Router } from 'express'
import type { Db } from '../../shared/db.ts'
import { validar, type ErrorApp } from '../../shared/errors.ts'
import { cuentaActual, requiereSesion } from '../auth/index.ts'
import { cancelarAlquiler } from './cancelacion.ts'
import { registrarDevolucion } from './devolucion.ts'
import { lineaNoEncontrada, registrarEntrega } from './entrega.ts'
import { clientesConAlquileres, consultaListaSchema, listarAlquileres } from './lista.ts'
import { alquilerNoEncontrado, crearReserva, opcionesDeReserva, verAlquiler } from './service.ts'

/** Mayor valor de una columna `integer` de PostgreSQL. */
const ID_MAXIMO = 2_147_483_647

/** Un id de la URL. Uno que no es un entero positivo no puede existir: 404. */
function idDe(valor: string, noExiste: () => ErrorApp = alquilerNoEncontrado): number {
  const id = Number(valor)
  if (!/^\d+$/.test(valor) || id < 1 || id > ID_MAXIMO) throw noExiste()
  return id
}

/** Rutas de /api/alquileres: cualquier miembro del personal con sesión reserva y consulta. */
export function crearRutasAlquileres(db: Db) {
  const rutas = Router()
  rutas.use(requiereSesion(db))

  rutas.get('/', async (req, res) => {
    res.json(await listarAlquileres(db, validar(consultaListaSchema, req.query)))
  })

  // Antes de /:id, que la tomaría por un id.
  rutas.get('/opciones', async (_req, res) => {
    res.json(await opcionesDeReserva(db))
  })

  rutas.get('/clientes', async (_req, res) => {
    res.json(await clientesConAlquileres(db))
  })

  rutas.post('/', async (req, res) => {
    const datos = validar(reservaSchema, req.body)
    res.status(201).json(await crearReserva(db, datos, cuentaActual(res).id))
  })

  rutas.post('/:id/cancelacion', async (req, res) => {
    res.json(await cancelarAlquiler(db, idDe(req.params.id), cuentaActual(res).id))
  })

  rutas.get('/:id', async (req, res) => {
    res.json(await verAlquiler(db, idDe(req.params.id)))
  })

  rutas.post('/:id/lineas/:linea/entrega', async (req, res) => {
    const alquilerId = idDe(req.params.id)
    const lineaId = idDe(req.params.linea, lineaNoEncontrada)
    res.json(await registrarEntrega(db, { alquilerId, lineaId }, cuentaActual(res).id))
  })

  rutas.post('/:id/lineas/:linea/devolucion', async (req, res) => {
    const alquilerId = idDe(req.params.id)
    const lineaId = idDe(req.params.linea, lineaNoEncontrada)
    const datos = validar(devolucionSchema, req.body)
    res.json(await registrarDevolucion(db, { alquilerId, lineaId }, datos, cuentaActual(res).id))
  })

  return rutas
}
