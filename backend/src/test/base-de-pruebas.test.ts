import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { baseDePruebas, urlBaseDePruebas } from './base-de-pruebas.ts'

describe('base de pruebas', () => {
  it('tiene aplicadas las migraciones antes de la suite', async () => {
    const { rows } = await baseDePruebas().execute(
      sql`select extname from pg_extension where extname = 'btree_gist'`,
    )

    expect(rows).toEqual([{ extname: 'btree_gist' }])
  })

  describe('cada prueba parte de una base limpia', () => {
    // Tabla solo para esta prueba: se crea y se borra aquí, así no queda en la base.
    beforeAll(async () => {
      await baseDePruebas().execute(
        sql`create table if not exists prueba_aislamiento (id serial primary key, nombre text not null)`,
      )
    })

    afterAll(async () => {
      await baseDePruebas().execute(sql`drop table if exists prueba_aislamiento`)
    })

    // Las dos pruebas esperan lo mismo: si los datos o el contador de ids pasaran
    // de una prueba a otra, la segunda que se ejecute fallaría, en cualquier orden.
    it.each(['primera', 'segunda'])('inserta y lee una fila real (%s)', async (nombre) => {
      const db = baseDePruebas()

      await db.execute(sql`insert into prueba_aislamiento (nombre) values (${nombre})`)
      const { rows } = await db.execute(sql`select id, nombre from prueba_aislamiento`)

      expect(rows).toEqual([{ id: 1, nombre }])
    })
  })
})

describe('urlBaseDePruebas', () => {
  it('usa equitrak_test del docker compose local por defecto', () => {
    expect(urlBaseDePruebas({})).toBe('postgres://equitrak:equitrak@localhost:5433/equitrak_test')
  })

  it('usa TEST_DATABASE_URL si está definida', () => {
    const url = 'postgres://ci:ci@localhost:5432/equitrak_test'

    expect(urlBaseDePruebas({ TEST_DATABASE_URL: url })).toBe(url)
  })

  it('rechaza una base cuyo nombre no termina en _test, porque las pruebas borran sus datos', () => {
    expect(() =>
      urlBaseDePruebas({ TEST_DATABASE_URL: 'postgres://u:p@localhost:5433/equitrak' }),
    ).toThrow(/_test/)
  })
})
