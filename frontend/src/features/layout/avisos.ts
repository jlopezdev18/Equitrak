import { useSyncExternalStore } from 'react'

/** Enlace «Ver» de un aviso; la descripción completa su nombre accesible. */
export interface EnlaceDelAviso {
  to: string
  /** Lo que abre, como «la factura EQ-000001»: el lector de pantalla oye «Ver la factura…». */
  descripcion: string
}

/** Confirmación de una acción que salió bien. */
export interface Aviso {
  id: number
  mensaje: string
  enlace?: EnlaceDelAviso
}

/** Tiempo que el aviso queda en pantalla sin el puntero ni el foco encima. */
export const DURACION_DEL_AVISO = 8000

/** Avisos a la vez: al llegar otro, sale el más antiguo. */
const MAXIMO_DE_AVISOS = 3

let avisos: readonly Aviso[] = []
let siguienteId = 1
const temporizadores = new Map<number, ReturnType<typeof setTimeout>>()
const suscriptores = new Set<() => void>()

function publicar(siguientes: readonly Aviso[]) {
  avisos = siguientes
  for (const avisar of suscriptores) avisar()
}

function quitarTemporizador(id: number) {
  clearTimeout(temporizadores.get(id))
  temporizadores.delete(id)
}

function programarCierre(id: number) {
  quitarTemporizador(id)
  temporizadores.set(
    id,
    setTimeout(() => cerrarAviso(id), DURACION_DEL_AVISO),
  )
}

/**
 * Muestra la confirmación de una acción en el layout. Lo llaman las actions al
 * guardar, también las que navegan después: el aviso sobrevive al cambio de vista.
 */
export function avisar(aviso: Omit<Aviso, 'id'>): void {
  const nuevo = { ...aviso, id: siguienteId++ }
  const siguientes = [...avisos, nuevo]
  for (const { id } of siguientes.slice(0, -MAXIMO_DE_AVISOS)) quitarTemporizador(id)
  publicar(siguientes.slice(-MAXIMO_DE_AVISOS))
  programarCierre(nuevo.id)
}

export function cerrarAviso(id: number): void {
  quitarTemporizador(id)
  publicar(avisos.filter((aviso) => aviso.id !== id))
}

/** Detiene el cierre automático mientras se lee o se usa el aviso. */
export function pausarAviso(id: number): void {
  quitarTemporizador(id)
}

/** Vuelve a contar el tiempo entero del aviso, si sigue en pantalla. */
export function reanudarAviso(id: number): void {
  if (avisos.some((aviso) => aviso.id === id)) programarCierre(id)
}

/** Quita todos los avisos y sus temporizadores; las pruebas empiezan así cada caso. */
export function vaciarAvisos(): void {
  for (const id of temporizadores.keys()) quitarTemporizador(id)
  publicar([])
}

function suscribir(suscriptor: () => void) {
  suscriptores.add(suscriptor)
  return () => {
    suscriptores.delete(suscriptor)
  }
}

function leerAvisos() {
  return avisos
}

/** Los avisos en pantalla, del más antiguo al más reciente. */
export function useAvisos(): readonly Aviso[] {
  return useSyncExternalStore(suscribir, leerAvisos, leerAvisos)
}
