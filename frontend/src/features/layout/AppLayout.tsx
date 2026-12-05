import { NavLink, Outlet } from 'react-router'
import LogoutButton from '../auth/LogoutButton.tsx'
import { useCurrentAccount } from '../auth/session.ts'
import { sections } from './sections.ts'

/** Estructura de las vistas del personal: cabecera, navegación y contenido. */
export default function AppLayout() {
  const { nombreCompleto, rol } = useCurrentAccount()
  const visibleSections = sections.filter(({ adminOnly }) => !adminOnly || rol === 'admin')

  return (
    <div className="app-layout">
      <header className="app-header">
        <span className="app-brand">Equitrak</span>
        <nav className="app-nav" aria-label="Principal">
          <ul>
            {visibleSections.map(({ path, label }) => (
              <li key={path}>
                <NavLink to={`/${path}`}>{label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="app-account">
          <span className="app-account-name">{nombreCompleto}</span>
          <LogoutButton />
        </div>
      </header>
      <main className="app-content">
        <Outlet />
      </main>
    </div>
  )
}
