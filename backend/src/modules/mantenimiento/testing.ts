// Ayudantes de las pruebas de mantenimiento: la sesión de quien abre y cierra
// las órdenes, los equipos en cada estado y lo que queda guardado en la base.
import { hoyEnTegucigalpa, sumarDias } from '@equitrak/shared'
import { asc, eq, sql } from 'drizzle-orm'
import { baseDePruebas } from '../../test/base-de-pruebas.ts'
import { crearEquipo, crearPersonal } from '../../test/datos-de-prueba.ts'
import { sesiones } from '../auth/schema.ts'
import { generarToken, hashDelToken } from '../auth/sesiones.ts'
import { estadosEquipo, historialEstado } from '../seguimiento/schema.ts'
import { ordenesMantenimiento } from './schema.ts'

export type EstadoFisico = (typeof estadosEquipo.$inferInsert)['estadoFisico']

/** Día que queda a `n` días de hoy en Tegucigalpa, para que las pruebas no caduquen. */
export function dia(n: number): string {
  return sumarDias(hoyEnTegucigalpa(), n)
}

/**
 * Sesión vigente de una empleada aprobada, Ana López: abrir y cerrar órdenes no
 * exige ser admin. Devuelve la cookie y su id.
 */
export async function iniciarSesion(): Promise<{ cookie: string; personalId: number }> {
  const { id: personalId } = await crearPersonal({
    estadoCuenta: 'aprobada',
    rol: 'empleado',
    nombreCompleto: 'Ana López',
  })
  const token = generarToken()
  await baseDePruebas()
    .insert(sesiones)
    .values({
      id: hashDelToken(token),
      personalId,
      expiraEn: new Date(Date.now() + 60_000),
      recordarme: false,
    })
  return { cookie: `equitrak_sesion=${token}`, personalId }
}

/** Equipo EXC-001 con su estado físico actual en la bodega, como lo deja seguimiento. */
export async function equipoEn(
  estadoFisico: EstadoFisico = 'disponible',
  datos: Partial<Parameters<typeof crearEquipo>[0]> = {},
) {
  const equipo = await crearEquipo({
    codigoInterno: 'EXC-001',
    nombre: 'Excavadora CAT 320',
    ...datos,
  })
  await baseDePruebas()
    .insert(estadosEquipo)
    .values({ equipoId: equipo.id, estadoFisico, ubicacionDeclarada: 'Bodega' })
  return equipo
}

export async function estadoDelEquipo(equipoId: number) {
  const [estado] = await baseDePruebas()
    .select({
      estadoFisico: estadosEquipo.estadoFisico,
      ubicacionDeclarada: estadosEquipo.ubicacionDeclarada,
    })
    .from(estadosEquipo)
    .where(eq(estadosEquipo.equipoId, equipoId))
  return estado
}

export function historialDelEquipo(equipoId: number) {
  return baseDePruebas()
    .select()
    .from(historialEstado)
    .where(eq(historialEstado.equipoId, equipoId))
    .orderBy(asc(historialEstado.id))
}

export function ordenesDelEquipo(equipoId: number) {
  return baseDePruebas()
    .select()
    .from(ordenesMantenimiento)
    .where(eq(ordenesMantenimiento.equipoId, equipoId))
    .orderBy(asc(ordenesMantenimiento.id))
}

/** Hace fallar cada escritura del historial, que seguimiento hace al final del cambio de estado. */
export async function forzarFalloDelHistorial(): Promise<void> {
  await baseDePruebas().execute(sql`
    create function fallar_historial() returns trigger language plpgsql as $$
    begin
      raise exception 'Falla forzada del historial';
    end
    $$`)
  await baseDePruebas().execute(sql`
    create trigger fallar_historial before insert on historial_estado
    for each row execute function fallar_historial()`)
}

export async function quitarFalloDelHistorial(): Promise<void> {
  await baseDePruebas().execute(sql`drop trigger if exists fallar_historial on historial_estado`)
  await baseDePruebas().execute(sql`drop function if exists fallar_historial()`)
}
