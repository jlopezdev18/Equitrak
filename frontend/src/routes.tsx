import { redirect, type RouteObject } from 'react-router'
import { authRoutes } from './features/auth/routes.tsx'
import { requireAccount } from './features/auth/session.ts'
import DashboardPage from './features/dashboard/DashboardPage.tsx'

function redirectToLogin() {
  return redirect('/login')
}

export const routes: RouteObject[] = [
  { path: '/', loader: redirectToLogin },
  ...authRoutes,
  { path: 'dashboard', loader: requireAccount, Component: DashboardPage },
  { path: '*', loader: redirectToLogin },
]
