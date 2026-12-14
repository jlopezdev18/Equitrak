import { Check, X } from 'lucide-react'
import type { FocusEvent, PointerEvent } from 'react'
import { Link } from 'react-router'
import VisuallyHidden from '../../components/ui/VisuallyHidden.tsx'
import { cerrarAviso, pausarAviso, reanudarAviso, useAvisos, type Aviso } from './avisos.ts'
import './avisos.css'

interface AvisosProps {
  /** Lleva el foco al contenido cuando el aviso que lo tenía se cierra. */
  onFocoLibre: () => void
}

/**
 * Región de los avisos emergentes del layout. Está siempre en la página, vacía
 * hasta que una action confirma algo, para que los lectores de pantalla anuncien
 * cada aviso al aparecer sin mover el foco.
 */
export default function Avisos({ onFocoLibre }: AvisosProps) {
  const avisos = useAvisos()

  return (
    <div
      className="app-avisos"
      role="status"
      aria-live="polite"
      aria-atomic="false"
      aria-label="Avisos"
    >
      {avisos.map((aviso) => (
        <AvisoEmergente key={aviso.id} aviso={aviso} onFocoLibre={onFocoLibre} />
      ))}
    </div>
  )
}

interface AvisoEmergenteProps {
  aviso: Aviso
  onFocoLibre: () => void
}

/**
 * Un aviso: el mensaje, su enlace «Ver» si lo tiene y el botón para cerrarlo.
 * Se cierra solo, salvo mientras el puntero o el foco están en él.
 */
function AvisoEmergente({ aviso, onFocoLibre }: AvisoEmergenteProps) {
  const { id, mensaje, enlace } = aviso

  function cerrar() {
    cerrarAviso(id)
    onFocoLibre()
  }

  function reanudarAlSalirElPuntero(event: PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(document.activeElement)) reanudarAviso(id)
  }

  function reanudarAlSalirElFoco(event: FocusEvent<HTMLDivElement>) {
    const siguiente = event.relatedTarget
    if (siguiente instanceof Node && event.currentTarget.contains(siguiente)) return
    if (!event.currentTarget.matches(':hover')) reanudarAviso(id)
  }

  return (
    <div
      className="app-aviso"
      onPointerEnter={() => pausarAviso(id)}
      onPointerLeave={reanudarAlSalirElPuntero}
      onFocus={() => pausarAviso(id)}
      onBlur={reanudarAlSalirElFoco}
    >
      <span className="app-aviso-icono" aria-hidden="true">
        <Check />
      </span>
      <p className="app-aviso-mensaje">{mensaje}</p>
      {enlace ? (
        <Link className="app-aviso-enlace" to={enlace.to} onClick={cerrar}>
          Ver <VisuallyHidden>{enlace.descripcion}</VisuallyHidden>
        </Link>
      ) : null}
      <button
        className="app-aviso-cerrar"
        type="button"
        aria-label="Cerrar el aviso"
        onClick={cerrar}
      >
        <X aria-hidden />
      </button>
    </div>
  )
}
