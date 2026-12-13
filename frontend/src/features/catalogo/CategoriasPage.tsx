import { useLoaderData } from 'react-router'
import { useCurrentAccount } from '../auth/session.ts'
import { CategoriaFila, CategoriaFilaEditable } from './CategoriaFila.tsx'
import type { categoriasLoader } from './categorias.ts'
import NuevaCategoria from './NuevaCategoria.tsx'
import './catalogo.css'

/**
 * Categorías del catálogo. Todo el personal ve la lista; solo el admin crea,
 * renombra y elimina. La API aplica la misma regla con requiereRol.
 */
export default function CategoriasPage() {
  const categorias = useLoaderData<typeof categoriasLoader>()
  const isAdmin = useCurrentAccount().rol === 'admin'
  const Fila = isAdmin ? CategoriaFilaEditable : CategoriaFila

  return (
    <div className="categorias">
      <title>Categorías — Equitrak</title>
      <h1>Categorías</h1>
      <p>Grupos de equipos del mismo tipo, como excavadoras o compactadoras.</p>
      {isAdmin ? <NuevaCategoria /> : null}
      {categorias.length === 0 ? (
        <p>Aún no hay categorías.</p>
      ) : (
        <div
          className="categorias-table-wrapper"
          role="region"
          aria-label="Lista de categorías"
          tabIndex={0}
        >
          <table className="categorias-table">
            <caption className="visually-hidden">Categorías</caption>
            <thead>
              <tr>
                <th scope="col">Nombre</th>
                <th scope="col" className="categoria-equipos">
                  Equipos
                </th>
                {isAdmin ? <th scope="col">Acciones</th> : null}
              </tr>
            </thead>
            <tbody>
              {categorias.map((categoria) => (
                <Fila key={categoria.id} categoria={categoria} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
