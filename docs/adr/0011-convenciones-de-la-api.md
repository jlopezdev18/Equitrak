# Convenciones de la API

**Estado:** aceptada · **Fecha:** 2026-11-19

La API es REST con JSON bajo `/api`, con recursos en español y plural
(`/api/equipos`, `/api/alquileres/:id/devolucion`). Todos los errores usan el
mismo formato, para que el frontend pueda mostrarlos junto a cada campo:

```json
{
  "error": {
    "codigo": "VALIDACION",
    "mensaje": "Revise los campos marcados.",
    "campos": { "telefono": "Debe tener al menos 7 caracteres." }
  }
}
```

## Convenciones

- `campos` solo aparece en errores de validación de Zod.
- Las listas se paginan con `?pagina=&limite=`.
- Los importes se expresan en lempiras (HNL) con 2 decimales.
- Las fechas de alquiler son días completos en la zona horaria
  America/Tegucigalpa.
- La configuración (`DATABASE_URL`, claves de Twilio, clave de las tareas
  programadas) se valida con Zod al arrancar; si falta algo, el servidor no
  arranca.
