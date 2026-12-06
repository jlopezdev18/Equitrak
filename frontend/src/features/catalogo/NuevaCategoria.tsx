import type { DatosCategoria } from '@equitrak/shared'
import { useState } from 'react'
import { useFetcher } from 'react-router'
import CategoriaForm from './CategoriaForm.tsx'
import type { CategoriaActionResult, CategoriaSubmission } from './categorias.ts'

/**
 * «Nueva categoría» abre el formulario y lo cierra al guardar o cancelar. El foco
 * vuelve al botón, salvo al cargar la vista.
 */
export default function NuevaCategoria() {
  const fetcher = useFetcher<CategoriaActionResult>()
  const [stage, setStage] = useState<'initial' | 'open' | 'closed'>('initial')
  const created = fetcher.data?.type === 'success' ? fetcher.data.categoria : undefined
  const formOpen = stage === 'open' && !created

  function openForm() {
    fetcher.reset()
    setStage('open')
  }

  async function save(values: DatosCategoria) {
    const submission: CategoriaSubmission = values
    await fetcher.submit(submission, { method: 'POST', encType: 'application/json' })
  }

  return (
    <div className="categoria-nueva">
      {formOpen ? (
        <CategoriaForm
          label="Nueva categoría"
          submitLabel="Crear categoría"
          fetcher={fetcher}
          onSave={save}
          onCancel={() => setStage('closed')}
        />
      ) : (
        <button
          className="categoria-button categoria-button-primary"
          type="button"
          autoFocus={stage !== 'initial'}
          onClick={openForm}
        >
          Nueva categoría
        </button>
      )}
      <p className="categoria-status" role="status">
        {created ? `Se creó la categoría «${created.nombre}».` : null}
      </p>
    </div>
  )
}
