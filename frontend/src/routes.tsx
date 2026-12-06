import { redirect, type RouteObject } from 'react-router'
import { authRoutes } from './features/auth/routes.tsx'
import { appRoutes } from './features/layout/routes.tsx'
import NotFoundPage from './features/not-found/NotFoundPage.tsx'

function redirectToLogin() {
  return redirect('/login')
}

export const routes: RouteObject[] = [
  { path: '/', loader: redirectToLogin },
  ...authRoutes,
  ...appRoutes,
  { path: '*', Component: NotFoundPage },
]
