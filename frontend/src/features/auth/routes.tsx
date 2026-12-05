import { redirect, type RouteObject } from 'react-router'
import { loginAction, logoutAction, registerAction } from './actions.ts'
import AuthLayout from './AuthLayout.tsx'
import LoginForm from './LoginForm.tsx'
import RegisterForm from './RegisterForm.tsx'
import { redirectIfSignedIn } from './session.ts'

export const authRoutes: RouteObject[] = [
  {
    Component: AuthLayout,
    loader: redirectIfSignedIn,
    // La sesión se comprueba al entrar; un login correcto ya navega al dashboard.
    shouldRevalidate: () => false,
    children: [
      { path: 'login', Component: LoginForm, action: loginAction },
      { path: 'registro', Component: RegisterForm, action: registerAction },
    ],
  },
  // Solo recibe el envío de «Cerrar sesión»; abrir /logout no cierra la sesión.
  { path: 'logout', action: logoutAction, loader: () => redirect('/login') },
]
