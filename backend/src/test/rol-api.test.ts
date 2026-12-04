// Rol de PostgreSQL con que se conecta la API (ADR 0015).
import { sql } from 'drizzle-orm'
import { afterEach, describe, expect, it } from 'vitest'
import { ROL_API } from '../shared/db.ts'
import { baseDeLaApi, baseDePruebas } from './base-de-pruebas.ts'
import { errorDeBase } from './datos-de-prueba.ts'

describe(`rol ${ROL_API}`, () => {
  it('no es superusuario ni tiene BYPASSRLS, así que se le aplican las políticas', async () => {
    const { rows } = await baseDePruebas().execute(
      sql`select rolsuper, rolbypassrls from pg_roles where rolname = ${ROL_API}`,
    )

    expect(rows).toEqual([{ rolsuper: false, rolbypassrls: false }])
  })

  it('es el rol con que consulta la API', async () => {
    const { rows } = await baseDeLaApi().execute(sql`select current_user as rol`)

    expect(rows).toEqual([{ rol: ROL_API }])
  })

  it('crea filas con id identity y las borra en una tabla sin RLS', async () => {
    const api = baseDeLaApi()

    const { rows } = await api.execute(
      sql`insert into categorias (nombre) values ('Grúas') returning id`,
    )
    const { rowCount } = await api.execute(sql`delete from categorias`)

    expect(rows).toEqual([{ id: 1 }])
    expect(rowCount).toBe(1)
  })

  it('no puede vaciar tablas con TRUNCATE, que se saltaría las políticas', async () => {
    expect(await errorDeBase(baseDeLaApi().execute(sql`truncate table pagos`))).toEqual({
      codigo: '42501',
    })
  })

  describe('en una tabla creada por una migración posterior', () => {
    afterEach(async () => {
      await baseDePruebas().execute(sql`drop table if exists prueba_permisos_api`)
    })

    it('recibe los mismos permisos sin otra migración', async () => {
      await baseDePruebas().execute(
        sql`create table prueba_permisos_api (id integer generated always as identity primary key)`,
      )

      const { rows } = await baseDeLaApi().execute(
        sql`insert into prueba_permisos_api default values returning id`,
      )

      expect(rows).toEqual([{ id: 1 }])
    })
  })
})
