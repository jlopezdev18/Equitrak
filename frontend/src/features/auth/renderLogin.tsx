import { renderToString } from 'react-dom/server'
import {
  createStaticHandler,
  createStaticRouter,
  StaticRouterProvider,
  type RouteObject,
} from 'react-router'
import AuthLayout from './AuthLayout.tsx'
import LoginForm from './LoginForm.tsx'

/**
 * Solo la vista de /login. La sesión (loader) y el envío (action) se resuelven en
 * el navegador, con las rutas de routes.tsx.
 */
const loginRoutes: RouteObject[] = [
  { Component: AuthLayout, children: [{ path: 'login', Component: LoginForm }] },
]

/**
 * HTML de la página de inicio de sesión, renderizado con los mismos componentes
 * que la app. vite.config.ts lo escribe en dist/login.html para quien abre /login
 * sin ejecutar JavaScript.
 */
export async function renderLogin(): Promise<string> {
  const { query, dataRoutes } = createStaticHandler(loginRoutes)
  const context = await query(new Request('http://localhost/login'))
  if (context instanceof Response) {
    throw new Error(`La ruta /login respondió ${context.status} al renderizarla.`)
  }
  const html = renderToString(
    <StaticRouterProvider
      router={createStaticRouter(dataRoutes, context)}
      context={context}
      hydrate={false}
    />,
  )
  // React adelanta el <title> de LoginForm; index.html ya lo trae.
  return html.replace(/<title>[^<]*<\/title>/, '')
}
