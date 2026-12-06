import type { RouteObject } from 'react-router'
import { personalAction, personalLoader } from './personal.ts'
import PersonalErrorBoundary from './PersonalErrorBoundary.tsx'
import PersonalPage from './PersonalPage.tsx'
import './personal.css'

/**
 * Vista «Personal» (ADR 0007), hija de RequireAdmin: un empleado ve el aviso de
 * acceso denegado, y el 403 de su loader no llega a mostrarse.
 */
export const personalRoute: RouteObject = {
  path: 'personal',
  loader: personalLoader,
  action: personalAction,
  Component: PersonalPage,
  ErrorBoundary: PersonalErrorBoundary,
}
