import { useId, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { NavLink, Outlet, useLocation, useNavigation } from 'react-router'
import LogoutButton from '../auth/LogoutButton.tsx'
import { useCurrentAccount } from '../auth/session.ts'
import { sections } from './sections.ts'
import './layout.css'

/**
 * Estructura de las vistas del personal: cabecera, navegación y contenido. En
 * pantallas estrechas la navegación y la cuenta se pliegan tras el botón «Menú».
 *
 * Al elegir otra sección, el contenido cambia al instante, sin transición de
 * vista: mientras dura una, el navegador descarta los clics, y cambiar rápido
 * de sección dejaba la vista en una anterior a la elegida.
 *
 * Mientras se cargan los datos de otra sección, el contenido actual queda
 * marcado como ocupado (`aria-busy`), y el enlace elegido, como pendiente.
 */
export default function AppLayout() {
  const { nombreCompleto, rol } = useCurrentAccount()
  const { pathname } = useLocation()
  const section = sectionOf(pathname)
  const navigation = useNavigation()
  const loadingOtherSection =
    navigation.state === 'loading' && sectionOf(navigation.location.pathname) !== section
  const visibleSections = sections.filter(({ adminOnly }) => !adminOnly || rol === 'admin')
  const [menuOpen, setMenuOpen] = useState(false)
  const panelId = useId()
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const mainRef = useRef<HTMLElement>(null)

  function skipToContent(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    mainRef.current?.focus()
  }

  function closeMenuOnEscape(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape' || !menuOpen) return
    setMenuOpen(false)
    menuButtonRef.current?.focus()
  }

  return (
    <div className="app-layout">
      <a className="skip-link" href="#contenido" onClick={skipToContent}>
        Saltar al contenido
      </a>
      <header className="app-header">
        <span className="app-brand">
          <svg className="app-brand-mark" viewBox="0 0 64 64" aria-hidden="true">
            <path fill="#146776" d="M19 9h38l-8 12H11Z" />
            <path fill="#ffffff" d="M12 26h38l-8 12H4Z" />
            <path fill="#D6723A" d="M22 43h38l-8 12H14Z" />
          </svg>
          Equitrak
        </span>
        <button
          ref={menuButtonRef}
          className="app-menu-toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-controls={panelId}
          onClick={() => setMenuOpen((open) => !open)}
        >
          Menú
        </button>
        <div className="app-panel" id={panelId} data-open={menuOpen} onKeyDown={closeMenuOnEscape}>
          <nav className="app-nav" aria-label="Principal">
            <ul>
              {visibleSections.map(({ path, label }) => (
                <li key={path}>
                  <NavLink to={`/${path}`} onClick={() => setMenuOpen(false)}>
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="app-account">
            <span className="app-account-name">{nombreCompleto}</span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main
        className="app-content"
        id="contenido"
        ref={mainRef}
        tabIndex={-1}
        aria-busy={loadingOtherSection || undefined}
      >
        <Outlet />
      </main>
    </div>
  )
}

/** Primer segmento de la ruta: la sección del menú a la que pertenece. */
function sectionOf(pathname: string) {
  return pathname.split('/')[1]
}
