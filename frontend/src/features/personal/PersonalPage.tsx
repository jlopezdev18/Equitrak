import { UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useFetcher, useLoaderData, useSearchParams } from 'react-router'
import { useCurrentAccount } from '../auth/session.ts'
import ContrasenaTemporalAviso from './ContrasenaTemporalAviso.tsx'
import MiembroFila from './MiembroFila.tsx'
import NuevoEmpleado from './NuevoEmpleado.tsx'
import type { PersonalActionResult, PersonalSubmission, personalLoader } from './personal.ts'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import EmptyState from '../../components/ui/EmptyState.tsx'
import Paginacion from '../../components/ui/Paginacion.tsx'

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
 * aprueba o rechaza las cuentas pendientes, desactiva o reactiva a los miembros y
 * les genera una contraseña temporal. La API aplica las mismas reglas.
 */
export default function PersonalPage() {
  const { datos, pagina, limite, total } = useLoaderData<typeof personalLoader>()
  const [searchParams] = useSearchParams()
  const pendingOnly = searchParams.get('estado') === 'pendiente'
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

  return (
    <div className="personal-page">
      <title>Personal — Equitrak</title>
      <h1>Personal</h1>
      <p>
        Cree las cuentas de los empleados, apruebe las cuentas creadas desde el registro y gestione
        el acceso del personal.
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
      {total === 0 ? (
        <EmptyState title={summaryOf(total, pendingOnly)} icon={<UserRound />}>
          {pendingOnly ? (
            <>
              <p>Las cuentas creadas desde el registro esperan aquí su aprobación.</p>
              <ButtonLink variant="secondary" to="/personal">
                Ver todo el personal
              </ButtonLink>
            </>
          ) : (
            <p>Cree la primera cuenta de empleado con «Crear empleado».</p>
          )}
        </EmptyState>
      ) : (
        <p className="personal-summary">{summaryOf(total, pendingOnly)}</p>
      )}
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
      <Paginacion pagina={pagina} limite={limite} total={total} />
    </div>
  )
}
