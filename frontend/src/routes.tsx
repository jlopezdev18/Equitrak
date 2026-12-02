import { redirect, type RouteObject } from 'react-router'
import { authRoutes } from './features/auth/routes.tsx'

function redirectToLogin() {
  return redirect('/login')
}

export const routes: RouteObject[] = [
  { path: '/', loader: redirectToLogin },
  ...authRoutes,
  { path: '*', loader: redirectToLogin },
]
