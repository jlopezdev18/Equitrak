import type { DatosCliente } from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import {
  actualizarCliente,
  buscarCliente,
  buscarClientes,
  buscarClientesActivos,
  esDocumentoRepetido,
  insertarCliente,
  type Cliente,
} from './repository.ts'

function documentoRegistrado(): ErrorApp {
  return new ErrorApp(409, 'DOCUMENTO_REGISTRADO', 'Revise los campos marcados.', {
    documento: 'Ya existe un cliente con este documento.',
  })
}

export function clienteNoEncontrado(): ErrorApp {
  return new ErrorApp(404, 'NO_ENCONTRADO', 'El cliente no existe.')
}

/** El cliente con ese id, o null si no existe. Lo usan alquileres y facturación. */
export function obtenerCliente(db: Db, id: number): Promise<Cliente | null> {
  return buscarCliente(db, id)
}

/**
 * Los clientes pedidos que existen, activos o no, ordenados por nombre. Lo usa
 * alquileres para mostrar el cliente de cada alquiler de su lista.
 */
export function obtenerClientes(db: Db, ids: readonly number[]): Promise<Cliente[]> {
  return buscarClientes(db, ids)
}

/**
 * El cliente solo si está activo: un cliente inactivo conserva su historial, pero
 * no se le crean alquileres nuevos (ADR 0012).
 */
export async function obtenerClienteActivo(db: Db, id: number): Promise<Cliente | null> {
  const cliente = await buscarCliente(db, id)
  return cliente?.activo ? cliente : null
}

/** Clientes activos ordenados por nombre, para elegir el de un alquiler nuevo. */
export function obtenerClientesActivos(db: Db): Promise<Cliente[]> {
  return buscarClientesActivos(db)
}

/** Teléfono del cliente en E.164 para enviarle mensajes por WhatsApp, o null si no existe. */
export async function obtenerTelefono(db: Db, id: number): Promise<string | null> {
  return (await buscarCliente(db, id))?.telefono ?? null
}

export async function verCliente(db: Db, id: number): Promise<Cliente> {
  const cliente = await buscarCliente(db, id)
  if (!cliente) throw clienteNoEncontrado()
  return cliente
}

/** Registra un cliente activo. El documento no puede repetirse (409). */
export async function registrarCliente(db: Db, datos: DatosCliente): Promise<Cliente> {
  const cliente = await insertarCliente(db, datos)
  if (!cliente) throw documentoRegistrado()
  return cliente
}

/** Edita los datos del cliente; puede conservar su documento, pero no tomar el de otro. */
export async function editarCliente(db: Db, id: number, datos: DatosCliente): Promise<Cliente> {
  try {
    const cliente = await actualizarCliente(db, id, datos)
    if (!cliente) throw clienteNoEncontrado()
    return cliente
  } catch (error) {
    if (esDocumentoRepetido(error)) throw documentoRegistrado()
    throw error
  }
}

/** Marca el cliente como inactivo o lo reactiva. Nada se borra (ADR 0012). */
export async function cambiarEstadoCliente(db: Db, id: number, activo: boolean): Promise<Cliente> {
  const cliente = await actualizarCliente(db, id, { activo })
  if (!cliente) throw clienteNoEncontrado()
  return cliente
}
