import type { TrabajoDelDia } from '@equitrak/shared'
import { useId, useRef, useState, type KeyboardEvent } from 'react'
import Badge from '../../components/ui/Badge.tsx'
import { formatearDia } from '../alquileres/formato.ts'
import DashboardSection from './DashboardSection.tsx'
import LineaResumida from './LineaResumida.tsx'
import ListaDeLineas from './ListaDeLineas.tsx'

type Dia = 'hoy' | 'manana'

const dias: readonly Dia[] = ['hoy', 'manana']

const titulos: Record<Dia, string> = { hoy: 'Hoy', manana: 'Mañana' }

interface AgendaProps {
  hoy: TrabajoDelDia
  manana: TrabajoDelDia
}

/** Entregas y luego devoluciones del día: la API no da horas, así que se ordenan por tipo. */
function lineasDelDia({ entregas, devoluciones }: TrabajoDelDia) {
  return [
    ...entregas.map((linea) => ({ tipo: 'Entrega' as const, linea })),
    ...devoluciones.map((linea) => ({ tipo: 'Devolución' as const, linea })),
  ]
}

/** El día al que lleva cada tecla de las pestañas, o ninguno si la tecla no las mueve. */
function diaSegunLaTecla(tecla: string, actual: Dia): Dia | undefined {
  const indice = dias.indexOf(actual)
  switch (tecla) {
    case 'ArrowRight':
      return dias[(indice + 1) % dias.length]
    case 'ArrowLeft':
      return dias[(indice - 1 + dias.length) % dias.length]
    case 'Home':
      return dias[0]
    case 'End':
      return dias.at(-1)
    default:
      return undefined
  }
}

function EtiquetaDeLinea({ tipo }: { tipo: 'Entrega' | 'Devolución' }) {
  return <Badge tone={tipo === 'Entrega' ? 'info' : 'success'}>{tipo}</Badge>
}

/**
 * Agenda de hoy y mañana en pestañas (patrón de pestañas de WAI-ARIA): las
 * flechas, Inicio y Fin cambian de día y llevan el foco a la pestaña elegida.
 */
export default function Agenda({ hoy, manana }: AgendaProps) {
  const trabajo: Record<Dia, TrabajoDelDia> = { hoy, manana }
  const [activo, setActivo] = useState<Dia>('hoy')
  const pestanas = useRef(new Map<Dia, HTMLButtonElement>())
  const id = useId()

  function moverConTeclado(event: KeyboardEvent<HTMLButtonElement>) {
    const siguiente = diaSegunLaTecla(event.key, activo)
    if (!siguiente) return
    event.preventDefault()
    setActivo(siguiente)
    pestanas.current.get(siguiente)?.focus()
  }

  return (
    <DashboardSection title="Agenda">
      <div className="dashboard-pestanas" role="tablist" aria-label="Día de la agenda">
        {dias.map((dia) => {
          const seleccionada = dia === activo
          const { entregas, devoluciones } = trabajo[dia]
          return (
            <button
              key={dia}
              ref={(boton) => {
                if (boton) pestanas.current.set(dia, boton)
                else pestanas.current.delete(dia)
              }}
              className="dashboard-pestana"
              type="button"
              role="tab"
              id={`${id}-${dia}-pestana`}
              aria-selected={seleccionada}
              aria-controls={`${id}-${dia}-panel`}
              tabIndex={seleccionada ? 0 : -1}
              onClick={() => setActivo(dia)}
              onKeyDown={moverConTeclado}
            >
              {titulos[dia]}{' '}
              <span className="dashboard-pestana-cuenta">
                {entregas.length + devoluciones.length}
              </span>
            </button>
          )
        })}
      </div>
      {dias.map((dia) => {
        const { fecha } = trabajo[dia]
        const lineas = lineasDelDia(trabajo[dia])
        return (
          <div
            key={dia}
            className="dashboard-panel"
            role="tabpanel"
            id={`${id}-${dia}-panel`}
            aria-labelledby={`${id}-${dia}-pestana`}
            hidden={dia !== activo}
          >
            <p className="dashboard-fecha">
              <time dateTime={fecha}>{formatearDia(fecha)}</time>
            </p>
            <ListaDeLineas
              vacia={`No hay entregas ni devoluciones previstas para ${titulos[dia].toLowerCase()}.`}
            >
              {lineas.map(({ tipo, linea }) => (
                <LineaResumida key={`${tipo}-${linea.id}`} linea={linea}>
                  <EtiquetaDeLinea tipo={tipo} />
                </LineaResumida>
              ))}
            </ListaDeLineas>
          </div>
        )
      })}
    </DashboardSection>
  )
}
