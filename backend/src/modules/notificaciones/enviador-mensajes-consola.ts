import type { EnviadorMensajes } from './enviador-mensajes.ts'
import { textoDelMensaje, type Mensaje } from './mensaje.ts'

export interface MensajeEnviado {
  telefono: string
  mensaje: Mensaje
  /** El texto que habría recibido el cliente. */
  texto: string
}

/**
 * Enviador de desarrollo y pruebas: no envía nada, escribe el mensaje en el log y
 * lo guarda en `enviados` para que las pruebas lo comprueben.
 */
export class EnviadorMensajesConsola implements EnviadorMensajes {
  readonly enviados: MensajeEnviado[] = []
  readonly #log: (linea: string) => void

  constructor(log: (linea: string) => void = (linea) => console.info(linea)) {
    this.#log = log
  }

  async enviar(telefono: string, mensaje: Mensaje): Promise<void> {
    const texto = textoDelMensaje(mensaje)
    this.enviados.push({ telefono, mensaje, texto })
    this.#log(`[WhatsApp consola] ${telefono}: ${texto}`)
  }
}
