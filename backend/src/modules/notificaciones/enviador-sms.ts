import { ErrorApp } from '../../shared/errors.ts'

/**
 * Adapter de salida para los SMS (ADR 0009). La tarea de recordatorios depende de
 * esta interfaz, no de Twilio: en desarrollo y pruebas se usa la consola.
 */
export interface EnviadorSms {
  /** Envía `mensaje` al `telefono` en formato E.164. Lanza un ErrorEnvioSms si falla. */
  enviar(telefono: string, mensaje: string): Promise<void>
}

/**
 * El proveedor no envió el SMS. `detalle` explica el fallo para los logs sin
 * incluir las claves, el teléfono ni la respuesta completa del proveedor.
 */
export class ErrorEnvioSms extends ErrorApp {
  readonly detalle: string

  constructor(detalle: string) {
    super(502, 'SMS_NO_ENVIADO', 'No se pudo enviar el SMS.')
    this.name = 'ErrorEnvioSms'
    this.detalle = detalle
  }
}
