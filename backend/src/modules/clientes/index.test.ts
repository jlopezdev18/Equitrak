// Interfaz que usan alquileres y notificaciones (docs/arquitectura/c4.md).
import { describe, expect, it } from 'vitest'
import { baseDeLaApi } from '../../test/base-de-pruebas.ts'
import { crearCliente } from '../../test/datos-de-prueba.ts'
import {
  obtenerCliente,
  obtenerClienteActivo,
  obtenerClientes,
  obtenerClientesActivos,
  obtenerTelefono,
} from './index.ts'

describe('obtenerCliente', () => {
  it('devuelve el cliente, aunque esté inactivo, para mostrar su historial', async () => {
    const { id } = await crearCliente({ nombre: 'Ana Reyes', activo: false })

    expect(await obtenerCliente(baseDeLaApi(), id)).toMatchObject({
      id,
      nombre: 'Ana Reyes',
      activo: false,
    })
  })

  it('devuelve null si no existe', async () => {
    expect(await obtenerCliente(baseDeLaApi(), 999)).toBeNull()
  })
})

describe('obtenerClientes', () => {
  it('devuelve los clientes pedidos que existen, activos o no, ordenados por nombre', async () => {
    const bruno = await crearCliente({ nombre: 'Bruno Mejía' })
    const carla = await crearCliente({ nombre: 'Carla Paz', activo: false })
    await crearCliente({ nombre: 'Ana Reyes' })

    const clientes = await obtenerClientes(baseDeLaApi(), [carla.id, bruno.id, 999])

    expect(clientes.map(({ id }) => id)).toEqual([bruno.id, carla.id])
  })

  it('devuelve una lista vacía si no se pide ninguno', async () => {
    await crearCliente()

    expect(await obtenerClientes(baseDeLaApi(), [])).toEqual([])
  })
})

describe('obtenerClienteActivo', () => {
  it('devuelve el cliente activo, al que se le pueden crear alquileres', async () => {
    const { id } = await crearCliente()

    expect(await obtenerClienteActivo(baseDeLaApi(), id)).toMatchObject({ id, activo: true })
  })

  it('devuelve null si el cliente está inactivo o no existe', async () => {
    const { id } = await crearCliente({ activo: false })

    expect(await obtenerClienteActivo(baseDeLaApi(), id)).toBeNull()
    expect(await obtenerClienteActivo(baseDeLaApi(), 999)).toBeNull()
  })
})

describe('obtenerClientesActivos', () => {
  it('devuelve solo los clientes activos, ordenados por nombre, para elegirlos al reservar', async () => {
    const bruno = await crearCliente({ nombre: 'Bruno Mejía' })
    await crearCliente({ nombre: 'Carla Paz', activo: false })
    const ana = await crearCliente({ nombre: 'Ana Reyes' })

    const activos = await obtenerClientesActivos(baseDeLaApi())

    expect(activos.map(({ id }) => id)).toEqual([ana.id, bruno.id])
  })
})

describe('obtenerTelefono', () => {
  it('devuelve el teléfono en E.164 para enviar mensajes por WhatsApp', async () => {
    const { id } = await crearCliente({ telefono: '+50498765432' })

    expect(await obtenerTelefono(baseDeLaApi(), id)).toBe('+50498765432')
  })

  it('devuelve null si el cliente no existe', async () => {
    expect(await obtenerTelefono(baseDeLaApi(), 999)).toBeNull()
  })
})
