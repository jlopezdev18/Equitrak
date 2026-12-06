import type { Categoria, DatosCategoria } from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import {
  actualizarNombre,
  borrarCategoria,
  buscarCategoria,
  insertarCategoria,
  listarCategorias,
} from './repository.ts'

/** El nombre es único sin distinguir mayúsculas (índice `categorias_nombre_unico`). */
function nombreRepetido(): ErrorApp {
  return new ErrorApp(409, 'CATEGORIA_REPETIDA', 'Revise los campos marcados.', {
    nombre: 'Ya existe una categoría con este nombre.',
  })
}

export function categoriaNoEncontrada(): ErrorApp {
  return new ErrorApp(404, 'NO_ENCONTRADO', 'La categoría no existe.')
}

export { listarCategorias }

/** Crea una categoría con el nombre sin espacios externos. */
export async function crearCategoria(db: Db, { nombre }: DatosCategoria): Promise<Categoria> {
  const categoria = await insertarCategoria(db, nombre.trim())
  if (!categoria) throw nombreRepetido()
  return categoria
}

export async function renombrarCategoria(
  db: Db,
  id: number,
  { nombre }: DatosCategoria,
): Promise<Categoria> {
  const resultado = await actualizarNombre(db, id, nombre.trim())
  if (resultado === 'no-existe') throw categoriaNoEncontrada()
  if (resultado === 'nombre-repetido') throw nombreRepetido()

  const categoria = await buscarCategoria(db, id)
  if (!categoria) throw categoriaNoEncontrada()
  return categoria
}

/** Una categoría con equipos no se borra: los equipos se dan de baja, no se eliminan (ADR 0012). */
export async function eliminarCategoria(db: Db, id: number): Promise<void> {
  const resultado = await borrarCategoria(db, id)
  if (resultado === 'no-existe') throw categoriaNoEncontrada()
  if (resultado === 'con-equipos') {
    throw new ErrorApp(
      409,
      'CATEGORIA_CON_EQUIPOS',
      'No se puede eliminar una categoría que tiene equipos.',
    )
  }
}
