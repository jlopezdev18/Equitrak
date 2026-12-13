import type { DatosNuevoEmpleado } from '@equitrak/shared'
import { useState } from 'react'
import { useFetcher } from 'react-router'
import EmpleadoForm from './EmpleadoForm.tsx'
import type { PersonalActionResult, PersonalSubmission } from './personal.ts'

/**
 * «Crear empleado» abre el formulario y lo cierra al guardar o cancelar (JOS-73).
 * Los empleados no se registran: los crea un admin. El foco vuelve al botón,
 * salvo al cargar la vista.
 */
export default function NuevoEmpleado() {
  const fetcher = useFetcher<PersonalActionResult>()
  const [stage, setStage] = useState<'initial' | 'open' | 'closed'>('initial')
  const created = fetcher.data?.type === 'success' ? fetcher.data.message : undefined
  const formOpen = stage === 'open' && !created

  function openForm() {
    fetcher.reset()
    setStage('open')
  }

  async function save(empleado: DatosNuevoEmpleado) {
    const submission: PersonalSubmission = { intent: 'crearEmpleado', empleado }
    await fetcher.submit(submission, { method: 'POST', encType: 'application/json' })
  }

  return (
    <div className="personal-nuevo">
      {formOpen ? (
        <EmpleadoForm fetcher={fetcher} onSave={save} onCancel={() => setStage('closed')} />
      ) : (
        <button
          className="personal-button personal-button-primary"
          type="button"
          autoFocus={stage !== 'initial'}
          onClick={openForm}
        >
          Crear empleado
        </button>
      )}
      <p className="personal-notice" role="status">
        {created ?? null}
      </p>
    </div>
  )
}
