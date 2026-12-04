// Filas mínimas y válidas para las pruebas del esquema. Cada ayudante acepta
// valores propios para probar una columna concreta.
import { alquileres, lineasAlquiler } from '../modules/alquileres/schema.ts'
import { personal } from '../modules/auth/schema.ts'
import { categorias, equipos } from '../modules/catalogo/schema.ts'
import { clientes } from '../modules/clientes/schema.ts'
import { baseDePruebas } from './base-de-pruebas.ts'

let consecutivo = 0

/** Número distinto en cada llamada, para valores que deben ser únicos. */
function siguiente(): number {
  consecutivo += 1
  return consecutivo
}

export async function crearPersonal(datos: Partial<typeof personal.$inferInsert> = {}) {
  const n = siguiente()
  const [fila] = await baseDePruebas()
    .insert(personal)
    .values({
      nombreCompleto: 'Ana López',
      correo: `ana${n}@gmail.com`,
      telefono: '9999-0000',
      hashContrasena: '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHRzYWx0$aGFzaGhhc2g',
      ...datos,
    })
    .returning()
  return fila
}

export async function crearCategoria(datos: Partial<typeof categorias.$inferInsert> = {}) {
  const [fila] = await baseDePruebas()
    .insert(categorias)
    .values({ nombre: `Excavadoras ${siguiente()}`, ...datos })
    .returning()
  return fila
}

export async function crearEquipo(datos: Partial<typeof equipos.$inferInsert> = {}) {
  const n = siguiente()
  const categoriaId = datos.categoriaId ?? (await crearCategoria()).id
  const [fila] = await baseDePruebas()
    .insert(equipos)
    .values({
      codigoInterno: `EXC-${n}`,
      numeroSerie: `SERIE-${n}`,
      nombre: 'Excavadora CAT 320',
      tarifaDiaria: '1500.00',
      ...datos,
      categoriaId,
    })
    .returning()
  return fila
}

export async function crearCliente(datos: Partial<typeof clientes.$inferInsert> = {}) {
  const n = siguiente()
  const [fila] = await baseDePruebas()
    .insert(clientes)
    .values({
      nombre: 'Constructora Lempira',
      tipo: 'empresa',
      documento: `0801-${n}`,
      telefono: '+50499990000',
      direccion: 'Tegucigalpa',
      ...datos,
    })
    .returning()
  return fila
}

export async function crearAlquiler(datos: Partial<typeof alquileres.$inferInsert> = {}) {
  const clienteId = datos.clienteId ?? (await crearCliente()).id
  const registradoPor = datos.registradoPor ?? (await crearPersonal()).id
  const [fila] = await baseDePruebas()
    .insert(alquileres)
    .values({ obra: 'Residencial Los Pinos', ...datos, clienteId, registradoPor })
    .returning()
  return fila
}

/** Línea reservada del 1 al 10 de marzo, con su propio alquiler y equipo si no se indican. */
export async function crearLinea(datos: Partial<typeof lineasAlquiler.$inferInsert> = {}) {
  const alquilerId = datos.alquilerId ?? (await crearAlquiler()).id
  const equipoId = datos.equipoId ?? (await crearEquipo()).id
  const [fila] = await baseDePruebas()
    .insert(lineasAlquiler)
    .values({
      fechaInicio: '2027-03-01',
      fechaFin: '2027-03-10',
      tarifaDiaria: '1500.00',
      ...datos,
      alquilerId,
      equipoId,
    })
    .returning()
  return fila
}

/**
 * Código de PostgreSQL y restricción que rechazó la escritura. Drizzle envuelve
 * el error de `pg` en `cause`. Si la escritura no falla, la prueba falla.
 */
export async function errorDeBase(
  escritura: Promise<unknown>,
): Promise<{ codigo: string; restriccion?: string }> {
  try {
    await escritura
  } catch (error) {
    const causa: unknown = error instanceof Error && error.cause ? error.cause : error
    if (typeof causa === 'object' && causa !== null && 'code' in causa) {
      const { code, constraint } = causa as { code: string; constraint?: string }
      return { codigo: code, ...(constraint && { restriccion: constraint }) }
    }
    throw error
  }
  throw new Error('Se esperaba que la base de datos rechazara la escritura.')
}
