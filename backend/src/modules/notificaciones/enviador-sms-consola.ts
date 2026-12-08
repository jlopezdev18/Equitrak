import type { EnviadorSms } from './enviador-sms.ts'

export interface SmsEnviado {
  telefono: string
  mensaje: string
}

/**
 * Enviador de desarrollo y pruebas: no envía nada, escribe el SMS en el log y lo
 * guarda en `enviados` para que las pruebas lo comprueben.
 */
export class EnviadorSmsConsola implements EnviadorSms {
  readonly enviados: SmsEnviado[] = []
  readonly #log: (linea: string) => void

  constructor(log: (linea: string) => void = (linea) => console.info(linea)) {
    this.#log = log
  }

  async enviar(telefono: string, mensaje: string): Promise<void> {
    this.enviados.push({ telefono, mensaje })
    this.#log(`[SMS consola] ${telefono}: ${mensaje}`)
  }
}
