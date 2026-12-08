import type { tipoNotificacion } from './schema.ts'

/** Recordatorio o aviso de vencimiento (CONTEXT.md). */
export type TipoMensaje = (typeof tipoNotificacion.enumValues)[number]

/** Lo que el cliente debe saber de una línea de alquiler, sin el texto ya escrito. */
export interface Mensaje {
  tipo: TipoMensaje
  /** Nombre del equipo alquilado. */
  equipo: string
  obra: string
  /** Fecha de fin de la línea, AAAA-MM-DD. */
  fechaFin: string
}

/**
 * Texto de cada mensaje con sus variables numeradas, tal como se registra la
 * plantilla de WhatsApp en Meta (ADR 0017). Si se cambia aquí, hay que registrar
 * de nuevo la plantilla y actualizar su ContentSid.
 */
export const PLANTILLAS: Readonly<Record<TipoMensaje, string>> = {
  recordatorio:
    'Equitrak: el alquiler de {{1}} en la obra {{2}} termina mañana, {{3}}. ' +
    'Por favor, prepare el equipo para su devolución.',
  aviso_vencimiento:
    'Equitrak: el alquiler de {{1}} en la obra {{2}} terminó el {{3}} y el equipo aún ' +
    'no se ha devuelto. Por favor, comuníquese con nosotros para coordinar la devolución.',
}

/** Valores de {{1}}, {{2}} y {{3}}: equipo, obra y fecha de fin en DD/MM/AAAA. */
export function variablesDelMensaje(mensaje: Mensaje): Record<string, string> {
  const [anio, mes, dia] = mensaje.fechaFin.split('-')
  return { 1: mensaje.equipo, 2: mensaje.obra, 3: `${dia}/${mes}/${anio}` }
}

/** El texto que recibe el cliente cuando no hay una plantilla configurada. */
export function textoDelMensaje(mensaje: Mensaje): string {
  const variables = variablesDelMensaje(mensaje)
  return PLANTILLAS[mensaje.tipo].replace(
    /\{\{(\d+)\}\}/g,
    (_marca, numero: string) => variables[numero] ?? '',
  )
}
