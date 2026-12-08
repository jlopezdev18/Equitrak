// Credenciales de Twilio inventadas para las pruebas, que nunca llaman a Twilio.
// Se construyen al ejecutar para que el código no contenga un literal con el
// formato de una clave real: los escáneres de secretos lo marcarían.

/** Las credenciales con los nombres que recibe EnviadorSmsTwilio. */
export const CREDENCIALES_TWILIO = {
  accountSid: `AC${'0'.repeat(32)}`,
  authToken: 'f'.repeat(32),
  // Número mágico de Twilio para pruebas: https://www.twilio.com/docs/iam/test-credentials
  from: '+15005550006',
}

/** Las mismas credenciales como variables de entorno, para cargarConfig. */
export const ENV_TWILIO = {
  TWILIO_ACCOUNT_SID: CREDENCIALES_TWILIO.accountSid,
  TWILIO_AUTH_TOKEN: CREDENCIALES_TWILIO.authToken,
  TWILIO_FROM: CREDENCIALES_TWILIO.from,
}
