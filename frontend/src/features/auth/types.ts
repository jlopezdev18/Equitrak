export interface PreviewFeedback {
  type: 'success' | 'info' | 'error'
  message: string
}

export interface LoginValues {
  email: string
  password: string
  remember: boolean
}

export interface RegisterValues {
  name: string
  email: string
  phone: string
  password: string
  passwordConfirm: string
  terms: boolean
}
