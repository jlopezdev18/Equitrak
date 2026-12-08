import { redirect, type RouteObject } from 'react-router'
import { changePasswordAction, loginAction, logoutAction, registerAction } from './actions.ts'
import AuthLayout from './AuthLayout.tsx'
import ChangePasswordForm from './ChangePasswordForm.tsx'
import LoginForm from './LoginForm.tsx'
import RegisterForm from './RegisterForm.tsx'
import { redirectIfSignedIn, requireTemporaryPassword } from './session.ts'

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
  // Cambio obligatorio de la contraseña temporal (ADR 0006), con el diseño del login.
  // Exige la sesión, así que no comparte el loader de redirectIfSignedIn.
  {
    Component: AuthLayout,
    children: [
      {
        path: 'cambiar-contrasena',
        Component: ChangePasswordForm,
        loader: requireTemporaryPassword,
        action: changePasswordAction,
        // Un error se muestra en el formulario; un cambio correcto ya navega.
        shouldRevalidate: () => false,
      },
    ],
  },
  // Solo recibe el envío de «Cerrar sesión»; abrir /logout no cierra la sesión.
  { path: 'logout', action: logoutAction, loader: () => redirect('/login') },
]
