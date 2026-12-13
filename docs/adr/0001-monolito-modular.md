# ADR 0001: Monolito modular por capas

**Estado:** aceptada · **Fecha:** 2026-11-19

## Contexto

Equitrak tiene nueve módulos de negocio: auth, catálogo, clientes, alquileres,
seguimiento, mantenimiento, facturación, reportes y notificaciones. Lo desarrolla
un equipo pequeño durante un semestre, para una sola empresa de alquiler con
pocos usuarios simultáneos.

Hay que elegir cómo dividir el backend. Una estructura sin límites mezcla las
reglas de un área con las de otra a medida que crece el código. Repartirlo en
varios servicios exige despliegues, comunicación por red y datos distribuidos
que la carga del sistema no justifica.

## Decisión

El backend es **un solo servicio Express dividido en módulos**, y cada módulo
tiene tres capas: `routes` (HTTP y validación), `service` (reglas de negocio) y
`repository` (SQL).

- Cada módulo vive en `backend/src/modules/<modulo>/` y expone su interfaz
  pública solo desde su `index.ts`.
- Un módulo usa a otro únicamente a través de esa interfaz: nunca importa su
  `repository` ni consulta sus tablas directamente.
- Lo transversal (conexión a la base de datos, errores, configuración y
  arranque) vive en `backend/src/shared/`. El middleware de sesión y de rol
  depende de las sesiones de `auth`, así que lo exporta ese módulo desde su
  `index.ts` y lo usan las rutas de los demás.
- El frontend replica la división con una carpeta `frontend/src/features/<modulo>/`
  por módulo.

### Opciones consideradas

- **Monolito sin módulos:** más rápido al principio, pero las reglas de un área
  terminan mezcladas con las de otra.
- **Microservicios:** exigen varios despliegues, comunicación por red y datos
  distribuidos, sin ninguna necesidad de escala que lo justifique.

## Consecuencias

**Positivas**

- Un solo despliegue, una sola base de datos y transacciones locales, por
  ejemplo al entregar una línea de alquiler y cambiar el estado físico del
  equipo a la vez.
- Los límites entre módulos son explícitos y se pueden extraer a un servicio
  aparte más adelante si alguno lo necesita.

**Negativas**

- La regla de comunicación por `index.ts` es lo que distingue este diseño de un
  monolito sin estructura; si se rompe, el diseño se degrada en silencio. El
  lint (`.oxlintrc.json`) solo detecta las importaciones del `repository` de
  otro módulo; el resto depende de la revisión de código.
- Todos los módulos escalan y se despliegan juntos; un fallo grave en uno afecta
  a toda la API.
- El diagrama C4 de componentes ([c4.md](../arquitectura/c4.md)) debe
  actualizarse cuando cambian las dependencias entre módulos.
