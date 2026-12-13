import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import LogoutButton from '../auth/LogoutButton.tsx'
import type { CurrentAccount } from '../auth/session.ts'

const roleLabels: Record<CurrentAccount['rol'], string> = {
  admin: 'Administrador',
  empleado: 'Empleado',
}

/** Iniciales del nombre y del último apellido, p. ej. «Ana López» → «AL». */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = words.at(0)?.charAt(0) ?? ''
  const last = words.length > 1 ? (words.at(-1)?.charAt(0) ?? '') : ''
  return `${first}${last}`.toLocaleUpperCase('es')
}

interface ProfileMenuProps {
  account: Pick<CurrentAccount, 'nombreCompleto' | 'correo' | 'rol'>
}

/**
 * Avatar con las iniciales de la cuenta que despliega sus datos y «Cerrar sesión».
 * Se cierra con Escape, con un clic fuera o al llevar el foco fuera del menú.
 */
export default function ProfileMenu({ account }: ProfileMenuProps) {
  const { nombreCompleto, correo, rol } = account
  const initials = initialsOf(nombreCompleto)
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Un clic fuera no siempre mueve el foco (p. ej. Safari no enfoca botones al pulsarlos).
  useEffect(() => {
    if (!open) return
    function closeOnOutsidePointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer)
  }, [open])

  function closeOnEscape(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape' || !open) return
    setOpen(false)
    buttonRef.current?.focus()
  }

  // Sin destino (p. ej. el botón se deshabilita mientras cierra la sesión) el menú sigue abierto.
  function closeOnFocusOut(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget
    if (next && !event.currentTarget.contains(next)) setOpen(false)
  }

  return (
    <div className="profile-menu" ref={rootRef} onKeyDown={closeOnEscape} onBlur={closeOnFocusOut}>
      <button
        ref={buttonRef}
        className="profile-trigger"
        type="button"
        aria-label={`Cuenta de ${nombreCompleto}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        <span className="profile-avatar" aria-hidden="true">
          {initials}
        </span>
        <svg className="profile-caret" viewBox="0 0 16 16" aria-hidden="true">
          <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      </button>
      <div className="profile-panel" id={panelId} hidden={!open}>
        {open ? (
          <>
            <div className="profile-summary">
              <span className="profile-avatar profile-avatar-large" aria-hidden="true">
                {initials}
              </span>
              <div className="profile-identity">
                <p className="profile-name">{nombreCompleto}</p>
                <p className="profile-email">{correo}</p>
                <p className="profile-role">{roleLabels[rol]}</p>
              </div>
            </div>
            <LogoutButton />
          </>
        ) : null}
      </div>
    </div>
  )
}
