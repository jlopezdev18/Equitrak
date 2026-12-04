// Lee el esquema real de la base desde pg_catalog para docs/db-export.json,
// con el formato que pide la entrega del curso. Solo lee: no cambia nada.
import { sql } from 'drizzle-orm'
import type { Db } from '../shared/db.ts'

// Alias `type` y no `interface`: db.execute exige filas asignables a Record<string, unknown>.
export type ColumnaExportada = {
  nombre: string
  tipo: string
  pk: boolean
  nulo: boolean
}

export type RelacionExportada = {
  columna: string
  /** Tabla y columna referidas, por ejemplo `clientes.id`. */
  referencia: string
}

export interface TablaExportada {
  nombre: string
  filas: number
  columnas: ColumnaExportada[]
  indices: string[]
  relaciones: RelacionExportada[]
  politicas_rls: string[]
}

export interface EsquemaExportado {
  generado_at: string
  motor: 'postgres'
  tablas: TablaExportada[]
}

type ConTabla<T> = T & { tabla: string }

/** Agrupa las filas de una consulta por tabla, sin la columna `tabla`. */
function porTabla<T>(filas: ConTabla<T>[]): Map<string, T[]> {
  const grupos = new Map<string, T[]>()
  for (const { tabla, ...resto } of filas) {
    grupos.set(tabla, [...(grupos.get(tabla) ?? []), resto as T])
  }
  return grupos
}

/**
 * Exporta las tablas del esquema public, en orden alfabético, con sus filas,
 * columnas, índices, llaves foráneas y políticas RLS. Las tablas de migraciones
 * de Drizzle están en el esquema drizzle y no se exportan.
 */
export async function exportarEsquema(db: Db, generadoAt = new Date()): Promise<EsquemaExportado> {
  // collate "C": el mismo orden en cualquier servidor, sin depender de su idioma.
  const { rows: tablas } = await db.execute<{ nombre: string }>(sql`
    select c.relname as nombre
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
    order by c.relname collate "C"`)

  const { rows: columnas } = await db.execute<ConTabla<ColumnaExportada>>(sql`
    select
      c.relname as tabla,
      a.attname as nombre,
      format_type(a.atttypid, a.atttypmod) as tipo,
      coalesce(a.attnum = any(pk.conkey), false) as pk,
      not a.attnotnull as nulo
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace
    left join pg_constraint pk on pk.conrelid = c.oid and pk.contype = 'p'
    where n.nspname = 'public' and c.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped
    order by a.attnum`)

  const { rows: indices } = await db.execute<ConTabla<{ nombre: string }>>(sql`
    select tablename as tabla, indexname as nombre
    from pg_indexes
    where schemaname = 'public'
    order by indexname collate "C"`)

  const { rows: relaciones } = await db.execute<ConTabla<RelacionExportada>>(sql`
    select
      c.relname as tabla,
      a.attname as columna,
      ref.relname || '.' || ref_a.attname as referencia
    from pg_constraint fk
    cross join lateral unnest(fk.conkey, fk.confkey) as par(columna, columna_ref)
    join pg_class c on c.oid = fk.conrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = fk.conrelid and a.attnum = par.columna
    join pg_class ref on ref.oid = fk.confrelid
    join pg_attribute ref_a on ref_a.attrelid = fk.confrelid and ref_a.attnum = par.columna_ref
    where n.nspname = 'public' and fk.contype = 'f'
    order by a.attname collate "C"`)

  const { rows: politicas } = await db.execute<ConTabla<{ nombre: string }>>(sql`
    select tablename as tabla, policyname as nombre
    from pg_policies
    where schemaname = 'public'
    order by policyname collate "C"`)

  const columnasPorTabla = porTabla(columnas)
  const indicesPorTabla = porTabla(indices)
  const relacionesPorTabla = porTabla(relaciones)
  const politicasPorTabla = porTabla(politicas)

  return {
    generado_at: generadoAt.toISOString(),
    motor: 'postgres',
    tablas: await Promise.all(
      tablas.map(async ({ nombre }) => ({
        nombre,
        filas: await contarFilas(db, nombre),
        columnas: columnasPorTabla.get(nombre) ?? [],
        indices: (indicesPorTabla.get(nombre) ?? []).map((indice) => indice.nombre),
        relaciones: relacionesPorTabla.get(nombre) ?? [],
        politicas_rls: (politicasPorTabla.get(nombre) ?? []).map((politica) => politica.nombre),
      })),
    ),
  }
}

/** Cuenta exacta de filas; las estadísticas de pg_class solo dan una estimación. */
async function contarFilas(db: Db, tabla: string): Promise<number> {
  const { rows } = await db.execute<{ filas: number }>(
    sql`select count(*)::integer as filas from ${sql.identifier(tabla)}`,
  )
  return rows[0]?.filas ?? 0
}

/** Los números que pide declarar la entrega, contados desde el export. */
export function resumirEsquema({ tablas }: EsquemaExportado) {
  const sumar = (contar: (tabla: TablaExportada) => number) =>
    tablas.reduce((total, tabla) => total + contar(tabla), 0)

  return {
    tablas: tablas.length,
    tablasConLlavePrimaria: tablas.filter((t) => t.columnas.some((c) => c.pk)).length,
    relaciones: sumar((t) => t.relaciones.length),
    indices: sumar((t) => t.indices.length),
    tablasConDatos: tablas.filter((t) => t.filas > 0).length,
    tablasConRls: tablas.filter((t) => t.politicas_rls.length > 0).length,
  }
}
