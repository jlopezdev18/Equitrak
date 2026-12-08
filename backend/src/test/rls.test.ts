// Políticas RLS de las tablas que no se editan ni se borran (ADR 0015).
import { sql, type SQL } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { historialEstado } from '../modules/seguimiento/schema.ts'
import { lineasFactura, pagos } from '../modules/facturacion/schema.ts'
import type { Db } from '../shared/db.ts'
import { baseDeLaApi, baseDePruebas } from './base-de-pruebas.ts'
import {
  crearEquipo,
  crearFactura,
  crearLinea,
  crearPersonal,
  crearTasaIsv,
} from './datos-de-prueba.ts'

/** Filas que afecta la consulta; por defecto, con el rol de la API. */
async function filasAfectadas(consulta: SQL, conexion: Db = baseDeLaApi()): Promise<number> {
  const { rowCount } = await conexion.execute(consulta)
  return rowCount ?? 0
}

async function crearHistorial(): Promise<void> {
  const [{ id: equipoId }, { id: personalId }] = await Promise.all([crearEquipo(), crearPersonal()])
  await baseDePruebas()
    .insert(historialEstado)
    .values({ equipoId, estadoNuevo: 'disponible', ubicacion: 'Bodega', personalId })
}

async function crearPago(): Promise<void> {
  const { id: facturaId, emitidaPor: registradoPor } = await crearFactura()
  await baseDePruebas()
    .insert(pagos)
    .values({ facturaId, fecha: '2027-03-12', monto: '500.00', metodo: 'efectivo', registradoPor })
}

async function crearLineaFactura(): Promise<void> {
  const [{ id: facturaId }, { id: lineaAlquilerId }] = await Promise.all([
    crearFactura(),
    crearLinea(),
  ])
  await baseDePruebas().insert(lineasFactura).values({
    facturaId,
    lineaAlquilerId,
    descripcion: 'EXC-1 Excavadora CAT 320',
    dias: 1,
    tarifaDiaria: '1500.00',
    cargoPorRetraso: '0.00',
    importe: '1500.00',
  })
}

const tablas = [
  {
    tabla: 'historial_estado',
    crear: crearHistorial,
    actualizar: sql`update historial_estado set nota = 'editada'`,
    politicas: ['historial_estado_insert', 'historial_estado_select'],
    permiteActualizar: false,
  },
  {
    tabla: 'pagos',
    crear: crearPago,
    actualizar: sql`update pagos set monto = 1`,
    politicas: ['pagos_insert', 'pagos_select'],
    permiteActualizar: false,
  },
  {
    tabla: 'lineas_factura',
    crear: crearLineaFactura,
    actualizar: sql`update lineas_factura set descripcion = 'editada'`,
    politicas: ['lineas_factura_insert', 'lineas_factura_select'],
    permiteActualizar: false,
  },
  {
    tabla: 'facturas',
    crear: async () => void (await crearFactura()),
    actualizar: sql`update facturas set motivo_anulacion = motivo_anulacion`,
    politicas: ['facturas_insert', 'facturas_select', 'facturas_update'],
    permiteActualizar: true,
  },
  {
    tabla: 'tasas_isv',
    crear: async () => void (await crearTasaIsv()),
    actualizar: sql`update tasas_isv set tasa = 0.2`,
    politicas: ['tasas_isv_insert', 'tasas_isv_select'],
    permiteActualizar: false,
  },
]

describe.each(tablas)(
  'RLS en $tabla',
  ({ tabla, crear, actualizar, politicas, permiteActualizar }) => {
    it('tiene RLS habilitada y forzada, con sus políticas', async () => {
      const { rows } = await baseDePruebas().execute<{
        habilitada: boolean
        forzada: boolean
        politicas: string[]
      }>(sql`
      select c.relrowsecurity as habilitada, c.relforcerowsecurity as forzada,
             array(select policyname::text from pg_policies p
                   where p.tablename = c.relname order by policyname) as politicas
        from pg_class c
       where c.relname = ${tabla} and c.relnamespace = 'public'::regnamespace`)

      expect(rows[0]).toEqual({ habilitada: true, forzada: true, politicas })
    })

    it('la API lee la fila, pero no la borra', async () => {
      await crear()
      const tablaSql = sql.identifier(tabla)

      expect(await filasAfectadas(sql`select * from ${tablaSql}`)).toBe(1)
      expect(await filasAfectadas(sql`delete from ${tablaSql}`)).toBe(0)
    })

    it(`la API ${permiteActualizar ? 'sí' : 'no'} la edita`, async () => {
      await crear()

      expect(await filasAfectadas(actualizar)).toBe(permiteActualizar ? 1 : 0)
    })

    // Las migraciones y los scripts usan el rol dueño, que se salta las políticas.
    it('el rol dueño de las tablas sí la borra', async () => {
      await crear()

      expect(await filasAfectadas(sql`delete from ${sql.identifier(tabla)}`, baseDePruebas())).toBe(
        1,
      )
    })
  },
)
