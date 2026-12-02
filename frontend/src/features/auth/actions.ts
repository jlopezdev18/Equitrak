import type { PreviewFeedback } from './types.ts'

// Por ahora solo confirman la validación local. JOS-36 y JOS-37 los cambian por la API.

export function loginAction(): PreviewFeedback {
  return { type: 'success', message: 'Vista previa: formulario de inicio de sesión validado.' }
}

export function registerAction(): PreviewFeedback {
  return { type: 'success', message: 'Vista previa: formulario de registro validado.' }
}
