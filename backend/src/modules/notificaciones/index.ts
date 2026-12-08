// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export { crearEnviadorMensajes } from './crear-enviador-mensajes.ts'
export { ErrorEnvioMensaje, type EnviadorMensajes } from './enviador-mensajes.ts'
export { EnviadorMensajesConsola, type MensajeEnviado } from './enviador-mensajes-consola.ts'
export { textoDelMensaje, type Mensaje, type TipoMensaje } from './mensaje.ts'
export { crearRutasTareas } from './routes.ts'
