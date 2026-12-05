export interface PreviewFeedback {
  type: 'success' | 'info' | 'error'
  message: string
}

/** Resultado de una action de autenticación: el aviso y los errores de la API por campo. */
export interface AuthActionResult extends PreviewFeedback {
  fieldErrors?: Record<string, string>
}
