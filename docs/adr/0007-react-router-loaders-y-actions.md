# ADR 0007: React Router con loaders y actions

**Estado:** aceptada · **Fecha:** 2026-11-19

## Contexto

El frontend alterna vistas con el `#hash` de la URL, lo que basta para el
inicio de sesión y el registro, pero no para las pantallas de equipos,
alquileres y facturas, que necesitan rutas con parámetros y protección por
sesión. Además, AGENTS.md reserva los efectos para sincronizar con sistemas
externos, así que los datos del servidor no deben pedirse desde `useEffect`.

## Decisión

- El frontend usa **React Router** con rutas normales (`/equipos`,
  `/alquileres/:id`).
- Los datos se piden con sus **loaders** y se guardan con sus **actions**, sin
  una librería aparte de datos del servidor.
- Las rutas del personal se protegen con un loader que exige sesión.

### Opciones consideradas

- **TanStack Query:** caché e invalidación más finas, pero añade otra librería y
  otro modelo mental. React Router ya vuelve a ejecutar los loaders después de
  cada action.
- **`fetch` dentro de `useEffect`:** contradice AGENTS.md y obliga a gestionar a
  mano la carga, los errores y las condiciones de carrera.

## Consecuencias

**Positivas**

- Los datos se cargan antes de mostrar la ruta y se recargan solos después de
  cada action.
- La protección por sesión está en un solo loader, no repetida en cada vista.

**Negativas**

- La vista de registro deja de estar en `/#registro` y pasa a una ruta propia;
  las pruebas de navegación UI-03 deben adaptarse.
- No hay caché entre rutas: volver a una vista repite su petición.
