import { anulacionSchema, tasaIsvSchema } from '@equitrak/shared'
import { Router, type Request } from 'express'
import { pagoSchema, tasaIsvSchema } from '@equitrak/shared'
import { Router } from 'express'
import type { Db } from '../../shared/db.ts'
import { validar } from '../../shared/errors.ts'
import { cuentaActual, requiereRol, requiereSesion } from '../auth/index.ts'
import { anularFactura } from './anulacion.ts'
import {
  consultaFacturasSchema,
  facturaNoEncontrada,
  listarFacturas,
  verFactura,
} from './facturas.ts'
import { registrarPago } from './pagos.ts'
import { fijarTasaIsv, verTasaIsvVigente } from './tasa-isv.ts'

/** Mayor valor de una columna `integer` de PostgreSQL. */
const ID_MAXIMO = 2_147_483_647

/** El id de la factura en la URL. Uno que no es un entero positivo no puede existir: 404. */
function idDe(valor: string): number {
  const id = Number(valor)
  if (!/^\d+$/.test(valor) || id < 1 || id > ID_MAXIMO) throw facturaNoEncontrada()
  return id
}

/**
 * Rutas de /api/facturas: todo el personal con sesión consulta las facturas, y
 * solo el admin las anula. Las emite alquileres al registrar la devolución de
 * la última línea, así que aquí no se crean.
 */
export function crearRutasFacturas(db: Db) {
  const rutas = Router()
  rutas.use(requiereSesion(db))

  rutas.get('/', async (req, res) => {
    res.json(await listarFacturas(db, validar(consultaFacturasSchema, req.query)))
  })

  rutas.get('/:id', async (req, res) => {
    res.json(await verFactura(db, idDe(req.params.id)))
  })

  rutas.post('/:id/anulacion', requiereRol('admin'), async (req: Request<{ id: string }>, res) => {
    const id = idDe(req.params.id)
    const datos = validar(anulacionSchema, req.body)
    res.json(await anularFactura(db, id, datos, cuentaActual(res).id))
  rutas.post('/:id/pagos', async (req, res) => {
    const id = idDe(req.params.id)
    const datos = validar(pagoSchema, req.body)
    res.status(201).json(await registrarPago(db, id, datos, cuentaActual(res).id))
  })

  return rutas
}

/**
 * Rutas de /api/tasas-isv: todo el personal con sesión consulta la tasa
 * vigente, y solo el admin fija una nueva.
 */
export function crearRutasTasasIsv(db: Db) {
  const rutas = Router()
  rutas.use(requiereSesion(db))

  rutas.get('/vigente', async (_req, res) => {
    res.json(await verTasaIsvVigente(db))
  })

  rutas.post('/', requiereRol('admin'), async (req, res) => {
    const datos = validar(tasaIsvSchema, req.body)
    res.status(201).json(await fijarTasaIsv(db, datos, cuentaActual(res).id))
  })

  return rutas
}
