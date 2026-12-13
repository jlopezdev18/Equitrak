import type { Categoria } from '@equitrak/shared'
import { useState } from 'react'
import { useFetcher } from 'react-router'
import type { CategoriaActionResult, CategoriaSubmission } from './categorias.ts'
import Button from '../../components/ui/Button.tsx'
import VisuallyHidden from '../../components/ui/VisuallyHidden.tsx'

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
          <Button
            variant="danger"
            type="button"
            // Se abre con un clic en «Eliminar», que deja de existir.
            autoFocus
            onClick={confirmDelete}
          >
            Confirmar <VisuallyHidden>eliminar {nombre}</VisuallyHidden>
          </Button>
          <Button variant="secondary" type="button" onClick={() => setStage('closed')}>
            Cancelar <VisuallyHidden>eliminar {nombre}</VisuallyHidden>
          </Button>
        </span>
      ) : (
        <Button
          variant="secondary"
          type="button"
          autoFocus={stage === 'closed'}
          onClick={() => setStage('confirming')}
        >
          Eliminar <VisuallyHidden>{nombre}</VisuallyHidden>
        </Button>
      )}
      {error ? (
        <p className="categoria-error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  )
}
