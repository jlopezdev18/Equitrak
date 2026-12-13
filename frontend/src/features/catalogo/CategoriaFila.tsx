import type { Categoria, DatosCategoria } from '@equitrak/shared'
import { useState } from 'react'
import { useFetcher } from 'react-router'
import CategoriaForm from './CategoriaForm.tsx'
import type { CategoriaActionResult, CategoriaSubmission } from './categorias.ts'
import EliminarCategoria from './EliminarCategoria.tsx'
import Button from '../../components/ui/Button.tsx'
import VisuallyHidden from '../../components/ui/VisuallyHidden.tsx'

interface CategoriaFilaProps {
  categoria: Categoria
}

/** Fila de solo lectura: lo que ve un empleado. */
export function CategoriaFila({ categoria }: CategoriaFilaProps) {
  return (
    <tr>
      <td>{categoria.nombre}</td>
      <td className="categoria-equipos">{categoria.equipos}</td>
    </tr>
  )
}

/**
 * Fila del admin: renombra la categoría en su sitio y la elimina si no tiene
 * equipos. Al guardar o cancelar, el foco vuelve a «Renombrar».
 */
export function CategoriaFilaEditable({ categoria }: CategoriaFilaProps) {
  const { id, nombre, equipos } = categoria
  const fetcher = useFetcher<CategoriaActionResult>()
  const [stage, setStage] = useState<'initial' | 'editing' | 'closed'>('initial')
  const editing = stage === 'editing' && fetcher.data?.type !== 'success'

  function startEditing() {
    fetcher.reset()
    setStage('editing')
  }

  async function save(values: DatosCategoria) {
    const submission: CategoriaSubmission = { ...values, id }
    await fetcher.submit(submission, { method: 'PATCH', encType: 'application/json' })
  }

  return (
    <tr>
      <td>
        {editing ? (
          <CategoriaForm
            label={`Renombrar ${nombre}`}
            submitLabel="Guardar"
            defaultNombre={nombre}
            fetcher={fetcher}
            onSave={save}
            onCancel={() => setStage('closed')}
          />
        ) : (
          nombre
        )}
      </td>
      <td className="categoria-equipos">{equipos}</td>
      <td>
        {editing ? null : (
          <div className="categoria-actions">
            <Button
              variant="secondary"
              type="button"
              autoFocus={stage !== 'initial'}
              onClick={startEditing}
            >
              Renombrar <VisuallyHidden>{nombre}</VisuallyHidden>
            </Button>
            {/* Una categoría con equipos no se elimina; la API también lo impide. */}
            {equipos === 0 ? <EliminarCategoria categoria={categoria} /> : null}
          </div>
        )}
      </td>
    </tr>
  )
}
