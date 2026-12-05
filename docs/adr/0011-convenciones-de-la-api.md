# ADR 0011: Convenciones de la API

**Estado:** aceptada · **Fecha:** 2026-11-19

## Contexto

El frontend muestra los errores junto a cada campo del formulario, así que
necesita recibirlos siempre con la misma forma. Varios módulos exponen recursos,
listas, importes y fechas, y sin convenciones comunes cada uno los resolvería de
una manera distinta.

## Decisión

La API es REST con JSON bajo `/api`, con recursos en español y plural
(`/api/equipos`, `/api/alquileres/:id/devolucion`). Todos los errores usan el
mismo formato:

```json
{
  "error": {
    "codigo": "VALIDACION",
    "mensaje": "Revise los campos marcados.",
    "campos": { "telefono": "Debe tener al menos 7 caracteres." }
  }
}
```

- `campos` aparece en los errores que se deben a un campo concreto: los de
  validación de Zod y los que detecta el servidor, como un correo ya registrado
  (409 `CORREO_REGISTRADO`). Las claves son los nombres de los campos del
  formulario.
- Las listas se paginan con `?pagina=&limite=`.
- Los importes se expresan en lempiras (HNL) con 2 decimales.
- Las fechas de alquiler son días completos en la zona horaria
  America/Tegucigalpa.
- La configuración (`DATABASE_URL`, claves de Twilio, clave de las tareas
  programadas) se valida con Zod al arrancar; si falta algo, el servidor no
  arranca.

### Opciones consideradas

- **GraphQL:** el frontend tiene pocas vistas y sus datos no justifican un
  esquema ni un cliente adicionales.
- **Recursos en inglés:** el dominio, el glosario y la interfaz están en
  español; traducir los nombres solo en la API añadiría otra capa de términos.

## Consecuencias

**Positivas**

- El frontend asocia cada mensaje de `campos` a su campo sin lógica propia de
  cada pantalla.
- Un error de configuración se detecta al arrancar, no en la primera petición
  que lo necesita.

**Negativas**

- Cada módulo nuevo debe seguir estas convenciones; no hay un generador ni un
  contrato OpenAPI que lo compruebe.
- Fijar la zona horaria obliga a convertir las fechas con cuidado en el
  servidor, que en Vercel corre en UTC.
