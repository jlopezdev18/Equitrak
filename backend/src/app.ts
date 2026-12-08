import express from 'express'
import {
  crearRutasAlquileres,
  crearRutasDisponibilidad,
  equiposConEstadoMostrado,
  estadosMostrados,
} from './modules/alquileres/index.ts'
import { crearRutasAuth, crearRutasPersonal } from './modules/auth/index.ts'
import { crearRutasCategorias, crearRutasEquipos } from './modules/catalogo/index.ts'
import { crearRutasClientes } from './modules/clientes/index.ts'
import { crearRutasDashboard } from './modules/dashboard/index.ts'
import { crearRutasFacturas, crearRutasTasasIsv } from './modules/facturacion/index.ts'
import { crearRutasMantenimiento } from './modules/mantenimiento/index.ts'
import { crearRutasTareas, type EnviadorMensajes } from './modules/notificaciones/index.ts'
import { crearRutasReportes } from './modules/reportes/index.ts'
import { crearRutasSalud } from './modules/salud/index.ts'
import {
  crearRutasSeguimiento,
  obtenerEstadosFisicos,
  registrarAlta,
} from './modules/seguimiento/index.ts'
import type { Db } from './shared/db.ts'
import { manejadorErrores, rutaNoEncontrada } from './shared/errors.ts'

/** Lo que la aplicación recibe desde fuera: server.ts en producción, los ayudantes en las pruebas. */
export interface Dependencias {
  db: Db
  /** Marca la cookie de sesión como `Secure`: solo en producción, para probar en http://localhost. */
  cookieSegura: boolean
  /** TAREAS_CLAVE: la exige POST /api/tareas/recordatorios. Sin ella, responde siempre 401. */
  claveTareas: string | undefined
  /** Twilio en producción y la consola en desarrollo y pruebas (ADR 0017). */
  enviadorMensajes: EnviadorMensajes
}

/** Único punto donde se ensamblan los módulos y se les pasa la conexión. */
export function crearApp({ db, cookieSegura, claveTareas, enviadorMensajes }: Dependencias) {
  const app = express()

  const api = express.Router()
  api.use(express.json())
  api.use('/tareas', crearRutasTareas(db, { clave: claveTareas, enviador: enviadorMensajes }))
  api.use('/auth', crearRutasAuth(db, { cookieSegura }))
  api.use('/categorias', crearRutasCategorias(db))
  api.use('/personal', crearRutasPersonal(db))
  api.use('/salud', crearRutasSalud(db))
  api.use('/clientes', crearRutasClientes(db))
  api.use('/alquileres', crearRutasAlquileres(db))
  api.use('/ordenes-mantenimiento', crearRutasMantenimiento(db))
  api.use('/reportes', crearRutasReportes(db))
  api.use('/facturas', crearRutasFacturas(db))
  api.use('/tasas-isv', crearRutasTasasIsv(db))
  api.use('/dashboard', crearRutasDashboard(db))
  // Historial y ubicación de cada equipo, y los equipos libres en unas fechas: van antes
  // de catálogo, que atiende el resto de /equipos.
  api.use('/equipos', crearRutasSeguimiento(db))
  api.use('/equipos', crearRutasDisponibilidad(db))
  // Catálogo recibe aquí las funciones de seguimiento y de alquileres para no importarlos:
  // los dos dependen de catálogo (docs/arquitectura/c4.md) y así no hay ciclos.
  api.use(
    '/equipos',
    crearRutasEquipos(db, {
      registrarAlta,
      obtenerEstadosFisicos,
      estadosMostrados,
      equiposConEstadoMostrado,
    }),
  )
  api.use(rutaNoEncontrada)

  app.use('/api', api)
  app.use(manejadorErrores)

  return app
}
