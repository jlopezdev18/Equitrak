// Interfaz de auth que usan otros módulos para mostrar a los responsables.
import { describe, expect, it } from 'vitest'
import { baseDeLaApi } from '../../test/base-de-pruebas.ts'
import { crearPersonal } from '../../test/datos-de-prueba.ts'
import { nombresDelPersonal } from './index.ts'

describe('nombresDelPersonal', () => {
  it('devuelve el nombre completo de cada miembro pedido que existe', async () => {
    const ana = await crearPersonal({ nombreCompleto: 'Ana López' })
    const luis = await crearPersonal({ nombreCompleto: 'Luis Mejía' })
    await crearPersonal({ nombreCompleto: 'Otra persona' })

    expect(await nombresDelPersonal(baseDeLaApi(), [ana.id, luis.id, ana.id, 999])).toEqual(
      new Map([
        [ana.id, 'Ana López'],
        [luis.id, 'Luis Mejía'],
      ]),
    )
  })

  it('no consulta la base si no se pide ningún miembro', async () => {
    expect(await nombresDelPersonal(baseDeLaApi(), [])).toEqual(new Map())
  })
})
