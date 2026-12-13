import { useEffect, useRef, useState } from 'react'
import { Link, useFetcher, useLoaderData, useSearchParams } from 'react-router'
import { useCurrentAccount } from '../auth/session.ts'
import ContrasenaTemporalAviso from './ContrasenaTemporalAviso.tsx'
import MiembroFila from './MiembroFila.tsx'
import NuevoEmpleado from './NuevoEmpleado.tsx'
import type { PersonalActionResult, PersonalSubmission, personalLoader } from './personal.ts'

function summaryOf(total: number, pendingOnly: boolean): string {
  if (pendingOnly) {
    if (total === 0) return 'No hay cuentas pendientes.'
    return total === 1 ? '1 cuenta pendiente' : `${total} cuentas pendientes`
  }
  if (total === 0) return 'Aún no hay personal registrado.'
  return total === 1 ? '1 miembro del personal' : `${total} miembros del personal`
}

/**
 * Vista «Personal», solo para el admin (ADR 0006): crea a los empleados (JOS-73),
 * aprueba o rechaza las cuentas pendientes, cambia el rol, desactiva o reactiva a
 * los miembros y les genera una contraseña temporal. La API aplica las mismas reglas.
 */
export default function PersonalPage() {
  const { datos, pagina, limite, total } = useLoaderData<typeof personalLoader>()
  const [searchParams] = useSearchParams()
  const pendingOnly = searchParams.get('estado') === 'pendiente'
  const totalPages = Math.max(1, Math.ceil(total / limite))
  const currentAccount = useCurrentAccount()
  const fetcher = useFetcher<PersonalActionResult>()
  const busy = fetcher.state !== 'idle'
  const result = fetcher.data
  const noticeRef = useRef<HTMLParagraphElement>(null)
  // La contraseña temporal se muestra hasta que el admin la oculta o sale de la vista.
  const [hiddenResult, setHiddenResult] = useState<PersonalActionResult>()
  const temporaryPassword = result === hiddenResult ? undefined : result?.temporaryPassword

  // Sincroniza el foco con el DOM ya actualizado: si el botón pulsado desapareció
  // con la lista nueva, como al aprobar en el filtro de pendientes, el foco pasa
  // al aviso en lugar de perderse en el body.
  useEffect(() => {
    if (fetcher.state === 'idle' && result?.type === 'success') {
      if (document.activeElement === document.body) noticeRef.current?.focus()
    }
  }, [fetcher.state, result])

  function act(submission: PersonalSubmission) {
    if (busy) return
    void fetcher.submit(submission, { method: 'POST', encType: 'application/json' })
  }

  /** Enlace a otra página que conserva el filtro. */
  function pageLink(page: number) {
    const params = new URLSearchParams(searchParams)
    if (page === 1) params.delete('pagina')
    else params.set('pagina', String(page))
    return { search: params.size > 0 ? `?${params}` : '' }
  }

  return (
    <div className="personal-page">
      <title>Personal — Equitrak</title>
      <h1>Personal</h1>
      <p>
        Cree las cuentas de los empleados, apruebe las cuentas creadas desde el registro y gestione
        el rol y el acceso del personal.
      </p>
      <NuevoEmpleado />
      <nav className="personal-filter" aria-label="Filtrar personal">
        <Link to="/personal" aria-current={pendingOnly ? undefined : 'page'}>
          Todo el personal
        </Link>
        <Link to="/personal?estado=pendiente" aria-current={pendingOnly ? 'page' : undefined}>
          Cuentas pendientes
        </Link>
      </nav>
      <p ref={noticeRef} className="personal-notice" role="status" tabIndex={-1}>
        {result?.type === 'success' ? result.message : null}
      </p>
      {temporaryPassword ? (
        <ContrasenaTemporalAviso
          temporaryPassword={temporaryPassword}
          onHide={() => {
            setHiddenResult(result)
            noticeRef.current?.focus()
          }}
        />
      ) : null}
      {result?.type === 'error' ? (
        <p className="personal-error" role="alert">
          {result.message}
        </p>
      ) : null}
      <p className="personal-summary">{summaryOf(total, pendingOnly)}</p>
      {datos.length > 0 ? (
        <div
          className="personal-table"
          role="region"
          aria-label="Lista del personal"
          aria-busy={busy || undefined}
          tabIndex={0}
        >
          <table>
            <caption className="visually-hidden">Personal</caption>
            <thead>
              <tr>
                <th scope="col">Nombre</th>
                <th scope="col">Correo electrónico</th>
                <th scope="col">Teléfono</th>
                <th scope="col">Rol</th>
                <th scope="col">Estado</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {datos.map((miembro) => (
                <MiembroFila
                  key={miembro.id}
                  miembro={miembro}
                  isCurrentAccount={miembro.id === currentAccount.id}
                  busy={busy}
                  onAction={act}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {totalPages > 1 ? (
        <nav className="personal-pagination" aria-label="Paginación">
          {pagina > 1 ? (
            <Link to={pageLink(pagina - 1)} rel="prev">
              Anterior
            </Link>
          ) : null}
          <span>{`Página ${pagina} de ${totalPages}`}</span>
          {pagina < totalPages ? (
            <Link to={pageLink(pagina + 1)} rel="next">
              Siguiente
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  )
}
