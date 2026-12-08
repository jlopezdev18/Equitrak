import { Link } from 'react-router'
import './not-found.css'

/**
 * Página de cualquier ruta que no existe. Vercel sirve además una copia estática
 * con estado 404 (`404.html`, ver notFoundHtml.ts), así que su contenido debe coincidir.
 */
export default function NotFoundPage() {
  return (
    <main className="not-found-page">
      <title>Página no encontrada — Equitrak</title>
      <svg className="not-found-mark" viewBox="0 0 64 64" aria-hidden="true">
        <path fill="#146776" d="M19 9h38l-8 12H11Z" />
        <path fill="#0F5C5C" d="M12 26h38l-8 12H4Z" />
        <path fill="#D6723A" d="M22 43h38l-8 12H14Z" />
      </svg>
      <p className="not-found-code">Error 404</p>
      <h1>Página no encontrada</h1>
      <p>La dirección que abrió no existe o ya no está disponible.</p>
      <Link className="not-found-link" to="/">
        Volver al inicio
      </Link>
    </main>
  )
}
