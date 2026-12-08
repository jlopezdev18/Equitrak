// Reporte de utilización por equipo y por categoría (docs/reportes.md). Reportes
// no tiene tablas ni lee las ajenas: combina lo que dan alquileres, catálogo y
// seguimiento (ADR 0001, ADR 0012).
import {
  diasDeAlquiler,
  hoyEnTegucigalpa,
  porcentajeDeUtilizacion,
  type ConsultaUtilizacion,
  type ReporteUtilizacion,
  type UtilizacionCategoria,
  type UtilizacionEquipo,
} from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { diasAlquiladosPorEquipo } from '../alquileres/index.ts'
import { obtenerEquiposConAlta } from '../catalogo/index.ts'
import { equiposConEstado } from '../seguimiento/index.ts'

/** Equipo del reporte con su categoría, para agruparlo. */
type FilaEquipo = UtilizacionEquipo & { categoriaId: number }

/** De la mayor utilización a la menor; a la par, por el texto de desempate. */
function porUtilizacion<T extends { utilizacion: number }>(desempate: (fila: T) => string) {
  return (a: T, b: T) =>
    b.utilizacion - a.utilizacion || desempate(a).localeCompare(desempate(b), 'es')
}

/**
 * Cada equipo que cuenta en el rango, con sus días alquilados y posibles. Sus
 * días posibles van desde su alta, o desde `desde` si es anterior, hasta
 * `hasta`, ambos incluidos; uno dado de alta después de `hasta` no cuenta. Los
 * que hoy están fuera de servicio no cuentan: ya no pueden alquilarse.
 */
async function utilizacionPorEquipo(
  db: Db,
  { desde, hasta }: ConsultaUtilizacion,
  hoy: string,
): Promise<FilaEquipo[]> {
  const [equipos, deBaja, alquilados] = await Promise.all([
    obtenerEquiposConAlta(db),
    equiposConEstado(db, 'fuera_de_servicio'),
    diasAlquiladosPorEquipo(db, { desde, hasta }, hoy),
  ])
  const fueraDeServicio = new Set(deBaja)

  const filas: FilaEquipo[] = []
  for (const { id, codigoInterno, nombre, categoriaId, categoria, fechaAlta } of equipos) {
    const inicio = fechaAlta > desde ? fechaAlta : desde
    if (fueraDeServicio.has(id) || inicio > hasta) continue

    const diasPosibles = diasDeAlquiler(inicio, hasta)
    // Un alquiler anterior al alta solo puede venir de datos cargados a mano: no
    // pasa del 100 %.
    const diasAlquilados = Math.min(alquilados.get(id) ?? 0, diasPosibles)
    filas.push({
      id,
      codigoInterno,
      nombre,
      categoriaId,
      categoria,
      diasAlquilados,
      diasPosibles,
      utilizacion: porcentajeDeUtilizacion(diasAlquilados, diasPosibles),
    })
  }
  return filas
}

/**
 * Cada categoría con equipos que cuentan en el rango: la suma de los días
 * alquilados de sus equipos entre la suma de sus días posibles.
 */
function agruparPorCategoria(equipos: FilaEquipo[]): UtilizacionCategoria[] {
  const categorias = new Map<number, UtilizacionCategoria>()
  for (const { categoriaId, categoria, diasAlquilados, diasPosibles } of equipos) {
    const fila = categorias.get(categoriaId) ?? {
      id: categoriaId,
      nombre: categoria,
      equipos: 0,
      diasAlquilados: 0,
      diasPosibles: 0,
      utilizacion: 0,
    }
    fila.equipos += 1
    fila.diasAlquilados += diasAlquilados
    fila.diasPosibles += diasPosibles
    categorias.set(categoriaId, fila)
  }
  return [...categorias.values()].map((fila) => ({
    ...fila,
    utilizacion: porcentajeDeUtilizacion(fila.diasAlquilados, fila.diasPosibles),
  }))
}

/**
 * La utilización de cada equipo o de cada categoría entre `desde` y `hasta`, de
 * la mayor a la menor. `hoy` (por defecto, hoy en Tegucigalpa) es el último día
 * que cuenta de un equipo que sigue fuera.
 */
export async function reporteUtilizacion(
  db: Db,
  consulta: ConsultaUtilizacion,
  hoy: string = hoyEnTegucigalpa(),
): Promise<ReporteUtilizacion> {
  const { desde, hasta, agrupar } = consulta
  const equipos = await utilizacionPorEquipo(db, consulta, hoy)

  if (agrupar === 'categoria') {
    const datos = agruparPorCategoria(equipos).sort(porUtilizacion(({ nombre }) => nombre))
    return { desde, hasta, agrupar, datos }
  }

  const datos = equipos
    .map(({ categoriaId: _categoriaId, ...fila }) => fila)
    .sort(porUtilizacion(({ codigoInterno }) => codigoInterno))
  return { desde, hasta, agrupar, datos }
}
