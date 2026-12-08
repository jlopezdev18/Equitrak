import { ErrorApp } from '../../shared/errors.ts'
import type { Mensaje } from './mensaje.ts'

/**
 * Adapter de salida para los mensajes al cliente (ADR 0017). La tarea de
 * recordatorios depende de esta interfaz, no de Twilio: en desarrollo y pruebas
 * se usa la consola.
 */
export interface EnviadorMensajes {
  /**
   * Envía el mensaje al `telefono` en formato E.164. Cada implementación decide si
   * usa una plantilla o el texto. Lanza un ErrorEnvioMensaje si falla.
   */
  enviar(telefono: string, mensaje: Mensaje): Promise<void>
}

/**
 * El proveedor no envió el mensaje. `detalle` explica el fallo para los logs sin
 * incluir las claves, el teléfono ni la respuesta completa del proveedor.
 */
export class ErrorEnvioMensaje extends ErrorApp {
  readonly detalle: string

  constructor(detalle: string) {
    super(502, 'MENSAJE_NO_ENVIADO', 'No se pudo enviar el mensaje.')
    this.name = 'ErrorEnvioMensaje'
    this.detalle = detalle
  }
}
