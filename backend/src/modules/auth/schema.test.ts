import { randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { baseDePruebas } from '../../test/base-de-pruebas.ts'
import { crearPersonal, errorDeBase } from '../../test/datos-de-prueba.ts'
import { personal, sesiones } from './schema.ts'

describe('tabla personal', () => {
  it('crea una cuenta pendiente de empleado, activa y sin cambio de contraseña obligatorio', async () => {
    const fila = await crearPersonal()

    expect(fila).toMatchObject({
      rol: 'empleado',
      estadoCuenta: 'pendiente',
      activo: true,
      debeCambiarContrasena: false,
    })
    expect(fila.creadoEn).toBeInstanceOf(Date)
  })

  it('rechaza un correo ya registrado', async () => {
    await crearPersonal({ correo: 'ana@gmail.com' })

    expect(await errorDeBase(crearPersonal({ correo: 'ana@gmail.com' }))).toEqual({
      codigo: '23505',
      restriccion: 'personal_correo_unique',
    })
  })

  it('crea un empleado sin correo', async () => {
    const fila = await crearPersonal({ rol: 'empleado', correo: null })

    expect(fila).toMatchObject({ rol: 'empleado', correo: null })
  })

  it('rechaza un admin sin correo', async () => {
    expect(await errorDeBase(crearPersonal({ rol: 'admin', correo: null }))).toEqual({
      codigo: '23514',
      restriccion: 'personal_admin_con_correo',
    })
  })

  // Se compara solo los dígitos, sin el código de país de Honduras.
  it.each(['9999-0000', '99990000', '+504 9999 0000', '50499990000'])(
    'rechaza un teléfono ya registrado escrito como %j',
    async (telefono) => {
      await crearPersonal({ telefono: '9999-0000' })

      expect(await errorDeBase(crearPersonal({ telefono }))).toEqual({
        codigo: '23505',
        restriccion: 'personal_telefono_unique',
      })
    },
  )

  it('admite teléfonos con los mismos dígitos finales y otro código de país', async () => {
    await crearPersonal({ telefono: '9999-0000' })

    await expect(crearPersonal({ telefono: '+1 503 9999 0000' })).resolves.toBeDefined()
  })

  it.each([' ana@gmail.com', 'Ana@gmail.com'])(
    'rechaza un correo sin normalizar: %j',
    async (correo) => {
      expect(await errorDeBase(crearPersonal({ correo }))).toEqual({
        codigo: '23514',
        restriccion: 'personal_correo_normalizado',
      })
    },
  )
})

describe('tabla sesiones', () => {
  it('guarda el hash del token como identificador', async () => {
    const { id: personalId } = await crearPersonal()
    const hash = randomBytes(32)

    await baseDePruebas()
      .insert(sesiones)
      .values({ id: hash, personalId, expiraEn: new Date(Date.now() + 60_000), recordarme: false })
    const [fila] = await baseDePruebas().select().from(sesiones).where(eq(sesiones.id, hash))

    expect(fila?.id.equals(hash)).toBe(true)
  })

  it('rechaza una sesión de un miembro del personal que no existe', async () => {
    const escritura = baseDePruebas()
      .insert(sesiones)
      .values({ id: randomBytes(32), personalId: 999, expiraEn: new Date(), recordarme: false })

    expect(await errorDeBase(escritura)).toMatchObject({ codigo: '23503' })
  })

  it('no permite borrar a un miembro del personal con sesiones', async () => {
    const { id: personalId } = await crearPersonal()
    await baseDePruebas()
      .insert(sesiones)
      .values({ id: randomBytes(32), personalId, expiraEn: new Date(), recordarme: true })

    const borrado = baseDePruebas().delete(personal).where(eq(personal.id, personalId))

    expect(await errorDeBase(borrado)).toMatchObject({ codigo: '23503' })
  })
})
