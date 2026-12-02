import type { RouteObject } from 'react-router'
import { loginAction, registerAction } from './actions.ts'
import AuthLayout from './AuthLayout.tsx'
import LoginForm from './LoginForm.tsx'
import RegisterForm from './RegisterForm.tsx'

export const authRoutes: RouteObject[] = [
  {
    Component: AuthLayout,
    children: [
      { path: 'login', Component: LoginForm, action: loginAction },
      { path: 'registro', Component: RegisterForm, action: registerAction },
    ],
  },
]
