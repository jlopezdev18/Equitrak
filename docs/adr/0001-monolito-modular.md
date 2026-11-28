# Monolito modular por capas

**Estado:** aceptada · **Fecha:** 2026-11-19

Equitrak tiene nueve módulos (auth, catálogo, clientes, alquileres, seguimiento,
mantenimiento, facturación, reportes y notificaciones), lo desarrolla un equipo
pequeño en un semestre y tiene poca carga. Por eso el backend es **un solo
servicio Express dividido en módulos**, y cada módulo tiene tres capas:
`routes` (HTTP y validación), `service` (reglas de negocio) y `repository` (SQL).

## Reglas entre módulos

- Cada módulo vive en `backend/src/modules/<modulo>/` y expone su interfaz
  pública solo desde su `index.ts`.
- Un módulo usa a otro únicamente a través de esa interfaz: nunca importa su
  `repository` ni consulta sus tablas directamente.
- Lo transversal (conexión a la base de datos, errores, middleware de auth,
  configuración) vive en `backend/src/shared/`.
- El frontend replica la división con una carpeta `frontend/src/features/<modulo>/`
  por módulo.

## Opciones consideradas

- **Monolito sin módulos:** más rápido al principio, pero las reglas de un área
  terminan mezcladas con las de otra.
- **Microservicios:** exigen varios despliegues, comunicación por red y datos
  distribuidos, sin ninguna necesidad de escala que lo justifique.

## Consecuencias

La regla de comunicación por `index.ts` es lo que distingue este diseño de un
monolito sin estructura; si se rompe, el diseño se degrada en silencio. El
diagrama C4 de componentes ([c4.md](../arquitectura/c4.md)) muestra estas
dependencias.
