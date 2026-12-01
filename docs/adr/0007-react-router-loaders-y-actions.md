# React Router con loaders y actions

**Estado:** aceptada · **Fecha:** 2026-11-19

El frontend pasa de alternar vistas con el `#hash` a **React Router** con rutas
normales (`/equipos`, `/alquileres/:id`). Los datos se piden con sus **loaders**
y se guardan con sus **actions**, sin una librería aparte de datos del servidor.
Las rutas del personal se protegen con un loader que exige sesión.

## Opciones consideradas

- **TanStack Query:** caché e invalidación más finas, pero añade otra librería y
  otro modelo mental. React Router ya vuelve a ejecutar los loaders después de
  cada action.
- **`fetch` dentro de `useEffect`:** contradice AGENTS.md, que reserva los
  efectos para sincronizar con sistemas externos.

## Consecuencias

La vista de registro deja de estar en `/#registro` y pasa a una ruta propia; las
pruebas de navegación UI-03 se adaptan a las nuevas rutas.
