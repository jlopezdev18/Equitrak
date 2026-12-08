/**
 * Primer segmento de cada ruta del frontend (React Router), además de `/`.
 * El despliegue sirve index.html con estado 200 en estas rutas y en las que
 * cuelgan de ellas, y 404.html con estado 404 en cualquier otra
 * (backend/src/scripts/salida-vercel.ts). Al añadir una ruta de primer nivel al
 * frontend, hay que añadirla aquí; frontend/src/routes.vercel.test.ts lo comprueba.
 */
export const rutasDelFrontend = [
  'login',
  'registro',
  'logout',
  'cambiar-contrasena',
  'dashboard',
  'equipos',
  'clientes',
  'alquileres',
  'facturas',
  'mantenimiento',
  'personal',
  'reportes',
] as const
