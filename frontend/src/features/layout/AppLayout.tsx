import { Menu, X } from 'lucide-react'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react'
import { NavLink, Outlet, useLocation, useNavigation } from 'react-router'
import { useCurrentAccount } from '../auth/session.ts'
import Avisos from './Avisos.tsx'
import ProfileMenu from './ProfileMenu.tsx'
import { sectionGroups, sections } from './sections.ts'
import './layout.css'

/**
 * Estructura de las vistas del personal: barra lateral con la navegación por
 * grupos y el menú de la cuenta al pie, y el contenido. En pantallas estrechas
 * la barra se reduce a la marca y el botón «Menú», que la abre como panel.
 *
 * Al elegir otra sección, el contenido cambia al instante, sin transición de
 * vista: mientras dura una, el navegador descarta los clics, y cambiar rápido
 * de sección dejaba la vista en una anterior a la elegida.
 *
 * Mientras se cargan los datos de otra sección, una barra fina lo indica
 * arriba, el contenido actual queda marcado como ocupado (`aria-busy`) y el
 * enlace elegido, como pendiente.
 *
 * Los avisos que confirman las acciones aparecen al pie, fuera del contenido,
 * así que siguen a la vista aunque la acción lleve a otra vista.
 */
export default function AppLayout() {
  const account = useCurrentAccount()
  const { rol } = account
  const { pathname } = useLocation()
  const section = sectionOf(pathname)
  const navigation = useNavigation()
  const loadingOtherSection =
    navigation.state === 'loading' && sectionOf(navigation.location.pathname) !== section
  const groups = sectionGroups
    .map((group) => ({
      group,
      items: sections.filter(
        (item) => item.group === group && (!item.adminOnly || rol === 'admin'),
      ),
    }))
    .filter(({ items }) => items.length > 0)
  const [menuOpen, setMenuOpen] = useState(false)
  const panelId = useId()
  const groupId = useId()
  const sidebarRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const mainRef = useRef<HTMLElement>(null)

  // Un clic fuera (también en el fondo oscurecido) cierra el panel del menú.
  useEffect(() => {
    if (!menuOpen) return
    function closeOnOutsidePointer(event: PointerEvent) {
      if (!sidebarRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer)
  }, [menuOpen])

  function skipToContent(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    mainRef.current?.focus()
  }

  // El menú de la cuenta marca como atendido el Escape con el que se cierra.
  function closeMenuOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== 'Escape' || event.defaultPrevented || !menuOpen) return
    setMenuOpen(false)
    menuButtonRef.current?.focus()
  }

  // El foco no queda en el contenido tapado por el panel.
  function closeMenuOnFocusOut(event: FocusEvent<HTMLElement>) {
    const next = event.relatedTarget
    if (next && !event.currentTarget.contains(next)) setMenuOpen(false)
  }

  return (
    <div className="app-layout">
      <a className="skip-link" href="#contenido" onClick={skipToContent}>
        Saltar al contenido
      </a>
      <header
        ref={sidebarRef}
        className="app-sidebar"
        onKeyDown={closeMenuOnEscape}
        onBlur={closeMenuOnFocusOut}
      >
        <div className="app-topbar">
          <span className="app-brand">
            <svg className="app-brand-mark" viewBox="0 0 64 64" aria-hidden="true">
              <path fill="#2a8a8f" d="M19 9h38l-8 12H11Z" />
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
            {menuOpen ? <X aria-hidden /> : <Menu aria-hidden />}
            Menú
          </button>
        </div>
        <div className="app-panel" id={panelId} data-open={menuOpen}>
          <nav className="app-nav" aria-label="Principal">
            {groups.map(({ group, items }, index) => (
              <div className="app-nav-group" key={group}>
                <p className="app-nav-heading" id={`${groupId}-${index}`}>
                  {group}
                </p>
                <ul aria-labelledby={`${groupId}-${index}`}>
                  {items.map(({ path, label, icon: Icon }) => (
                    <li key={path}>
                      <NavLink to={`/${path}`} onClick={() => setMenuOpen(false)}>
                        <Icon className="app-nav-icon" aria-hidden />
                        {label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <ProfileMenu account={account} />
        </div>
      </header>
      <div className="app-backdrop" data-open={menuOpen} aria-hidden="true" />
      {loadingOtherSection ? (
        <div className="app-progress" role="progressbar" aria-label="Cargando la sección" />
      ) : null}
      <main
        className="app-content"
        id="contenido"
        ref={mainRef}
        tabIndex={-1}
        aria-busy={loadingOtherSection || undefined}
      >
        <Outlet />
      </main>
      <Avisos onFocoLibre={() => mainRef.current?.focus({ preventScroll: true })} />
    </div>
  )
}

/** Primer segmento de la ruta: la sección del menú a la que pertenece. */
function sectionOf(pathname: string) {
  return pathname.split('/')[1]
}
