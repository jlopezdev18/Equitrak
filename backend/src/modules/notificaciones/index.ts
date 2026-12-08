// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export { crearEnviadorSms } from './crear-enviador-sms.ts'
export { ErrorEnvioSms, type EnviadorSms } from './enviador-sms.ts'
export { EnviadorSmsConsola, type SmsEnviado } from './enviador-sms-consola.ts'
