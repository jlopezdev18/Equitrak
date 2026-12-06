import type { Categoria } from '@equitrak/shared'
import { useState } from 'react'
import { useFetcher } from 'react-router'
import type { CategoriaActionResult, CategoriaSubmission } from './categorias.ts'

interface EliminarCategoriaProps {
  categoria: Pick<Categoria, 'id' | 'nombre'>
}

/**
 * «Eliminar» pide confirmación antes de borrar y muestra en la fila el aviso de la
 * API. Al confirmar o cancelar, el foco vuelve a «Eliminar».
 */
export default function EliminarCategoria({ categoria: { id, nombre } }: EliminarCategoriaProps) {
  const fetcher = useFetcher<CategoriaActionResult>()
  const [stage, setStage] = useState<'initial' | 'confirming' | 'closed'>('initial')
  const error = fetcher.data?.type === 'error' ? fetcher.data.message : undefined

  async function confirmDelete() {
    setStage('closed')
    const submission: CategoriaSubmission = { id }
    await fetcher.submit(submission, { method: 'DELETE', encType: 'application/json' })
  }

  return (
    <>
      {stage === 'confirming' ? (
        <span className="categoria-confirm">
          <span>¿Eliminar {nombre}?</span>
          <button
            className="categoria-button categoria-button-danger"
            type="button"
            // Se abre con un clic en «Eliminar», que deja de existir.
            autoFocus
            onClick={confirmDelete}
          >
            Confirmar <span className="visually-hidden">eliminar {nombre}</span>
          </button>
          <button className="categoria-button" type="button" onClick={() => setStage('closed')}>
            Cancelar <span className="visually-hidden">eliminar {nombre}</span>
          </button>
        </span>
      ) : (
        <button
          className="categoria-button"
          type="button"
          autoFocus={stage === 'closed'}
          onClick={() => setStage('confirming')}
        >
          Eliminar <span className="visually-hidden">{nombre}</span>
        </button>
      )}
      {error ? (
        <p className="categoria-error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  )
}
