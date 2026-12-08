import {
  hoyEnTegucigalpa,
  type Alquiler,
  type DatosDevolucion,
  type EstadoLinea,
} from '@equitrak/shared'
import type { Db, Transaccion } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { obtenerEquipos } from '../catalogo/index.ts'
import { emitirFactura } from '../facturacion/index.ts'
import {
  cambiarEstado,
  obtenerEstadosFisicos,
  UBICACION_BODEGA,
  type EstadoFisico,
} from '../seguimiento/index.ts'
import { lineaNoEncontrada } from './entrega.ts'
import { cargoPorRetraso, estadoDelAlquiler } from './estado.ts'
import {
  bloquearAlquiler,
  bloquearLineasDelAlquiler,
  marcarDevuelta,
  type FilaAlquiler,
  type FilaLinea,
} from './repository.ts'
import { alquilerNoEncontrado, verAlquiler } from './service.ts'

/** Por qué no se devuelve una línea que no está entregada. */
const lineaNoEntregada: Record<Exclude<EstadoLinea, 'entregada'>, string> = {
  reservada: 'La línea aún no se ha entregado.',
  devuelta: 'La línea ya se devolvió.',
  cancelada: 'La línea está cancelada: no se puede devolver.',
}

/** Cómo se nombra en el aviso el estado de un equipo que no figura como alquilado. */
const estadoInesperado: Record<Exclude<EstadoFisico, 'alquilado'>, string> = {
  disponible: 'disponible',
  en_mantenimiento: 'en mantenimiento',
  fuera_de_servicio: 'fuera de servicio',
}

/** Nota del historial: de qué alquiler vuelve el equipo, en qué condición y la nota de quien lo recibe. */
function notaDeLaDevolucion(alquilerId: number, { condicion, nota }: DatosDevolucion): string {
  const como = condicion === 'con_danos' ? 'con daños' : 'en buen estado'
  const resumen = `Devolución del alquiler n.º ${alquilerId} ${como}.`
  return nota ? `${resumen} ${nota}` : resumen
}

/**
 * Pide a facturación la factura del alquiler que acaba de quedar devuelto, con
 * cada línea descrita por el código y el nombre de su equipo, que da catálogo.
 */
async function facturar(
  tx: Transaccion,
  alquiler: FilaAlquiler,
  lineas: FilaLinea[],
  personalId: number,
): Promise<void> {
  const equipos = await obtenerEquipos(
    tx,
    lineas.map(({ equipoId }) => equipoId),
  )
  const equipoPorId = new Map(equipos.map((equipo) => [equipo.id, equipo]))
  await emitirFactura(
    tx,
    alquiler,
    lineas.map((linea) => {
      const equipo = equipoPorId.get(linea.equipoId)
      return {
        lineaAlquilerId: linea.id,
        descripcion: equipo ? `${equipo.codigoInterno} ${equipo.nombre}` : '',
        fechaInicio: linea.fechaInicio,
        fechaFin: linea.fechaFin,
        tarifaDiaria: linea.tarifaDiaria,
        cargoPorRetraso: linea.cargoPorRetraso ?? '0.00',
      }
    }),
    personalId,
  )
}

/**
 * Registra la devolución de una línea entregada (ADR 0013): en una sola
 * transacción, la línea pasa a devuelta con la fecha de hoy en Tegucigalpa y su
 * cargo por retraso, y seguimiento deja su equipo en la bodega, disponible si
 * vuelve en buen estado o en mantenimiento si vuelve con daños, con el cambio en
 * su historial a nombre de quien lo recibe. Con la última línea, el alquiler pasa
 * a devuelto, porque su estado se deduce de las líneas.
 *
 * Responde 404 si el alquiler o la línea no existen, y 409 si la línea no está
 * entregada o su equipo ya no figura como alquilado.
 *
 * Con la última línea, facturación emite la factura del alquiler en la misma
 * transacción (JOS-53): si falla, no se registra la devolución. Se bloquean
 * todas las líneas del alquiler, no solo la que vuelve. Así, una segunda
 * devolución simultánea de la misma línea espera y falla, y la de otra línea
 * espera y ve esta ya devuelta: si es la última, emite la factura, y nunca se
 * emiten dos ni ninguna.
 */
export async function registrarDevolucion(
  db: Db,
  { alquilerId, lineaId }: { alquilerId: number; lineaId: number },
  datos: DatosDevolucion,
  personalId: number,
): Promise<Alquiler> {
  await db.transaction(async (tx) => {
    const alquiler = await bloquearAlquiler(tx, alquilerId)
    if (!alquiler) throw alquilerNoEncontrado()
    const lineas = await bloquearLineasDelAlquiler(tx, alquilerId)
    const linea = lineas.find(({ id }) => id === lineaId)
    if (!linea) throw lineaNoEncontrada()

    if (linea.estado !== 'entregada') {
      throw new ErrorApp(409, 'LINEA_NO_DEVOLVIBLE', lineaNoEntregada[linea.estado])
    }
    // Para explicar el rechazo; `cambiarEstado` lo vuelve a comprobar con el estado bloqueado.
    const estado = (await obtenerEstadosFisicos(tx, [linea.equipoId])).get(linea.equipoId)
    if (estado && estado.estadoFisico !== 'alquilado') {
      throw new ErrorApp(
        409,
        'EQUIPO_NO_DEVOLVIBLE',
        `El equipo figura como ${estadoInesperado[estado.estadoFisico]}, no como alquilado: revise su estado antes de registrar la devolución.`,
      )
    }

    const fechaDevolucion = hoyEnTegucigalpa()
    const devolucion = {
      fechaDevolucion,
      cargoPorRetraso: cargoPorRetraso(linea, fechaDevolucion),
      devueltaConDanos: datos.condicion === 'con_danos',
    }
    await marcarDevuelta(tx, { lineaId, ...devolucion })
    await cambiarEstado(tx, {
      equipoId: linea.equipoId,
      estadoNuevo: devolucion.devueltaConDanos ? 'en_mantenimiento' : 'disponible',
      ubicacion: UBICACION_BODEGA,
      nota: notaDeLaDevolucion(alquilerId, datos),
      personalId,
    })

    // Las líneas como quedan: si todas volvieron, el alquiler pasa a devuelto y se factura.
    const despues = lineas.map((otra) =>
      otra.id === lineaId ? { ...otra, estado: 'devuelta' as const, ...devolucion } : otra,
    )
    const estadoFinal = estadoDelAlquiler({
      canceladoEn: alquiler.canceladoEn,
      lineas: despues.map((fila) => fila.estado),
    })
    if (estadoFinal === 'devuelto') await facturar(tx, alquiler, despues, personalId)
  })

  return verAlquiler(db, alquilerId)
}
