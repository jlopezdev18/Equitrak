import { sql } from 'drizzle-orm'
import type { Db } from '../../shared/db.ts'

export async function comprobarConexion(db: Db): Promise<void> {
  await db.execute(sql`select 1`)
}
