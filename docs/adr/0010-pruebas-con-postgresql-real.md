# ADR 0010: Pruebas de integración contra PostgreSQL real

**Estado:** aceptada · **Fecha:** 2026-11-19

## Contexto

Los riesgos del backend están en la base de datos: la restricción contra
alquileres solapados ([ADR 0004](0004-drizzle-y-restriccion-de-solapes.md)), las
transacciones de entrega y devolución y las consultas de los reportes. Una
prueba que sustituya la base de datos no comprobaría nada de eso.

## Decisión

- Las pruebas del backend llaman a la API completa con **Supertest** contra una
  **PostgreSQL real**: en local con `docker compose` y en GitHub Actions como
  _service container_.
- Las pruebas unitarias se reservan para lógica pura, como el cálculo del cargo
  por retraso o del estado mostrado.
- Cada prueba parte de una base de datos limpia.

### Opciones consideradas

- **Mocks del `repository`:** no comprobarían la restricción contra solapes, las
  transacciones ni las consultas de los reportes.
- **Base de datos en memoria (pg-mem):** no soporta `btree_gist` ni las
  restricciones de exclusión.

## Consecuencias

**Positivas**

- Las pruebas ejercitan el mismo motor, extensiones y migraciones que
  producción.
- Una prueba que pasa da confianza en el comportamiento observable de la API,
  no en detalles internos.

**Negativas**

- Para ejecutar las pruebas del backend en local hace falta Docker.
- Son más lentas que las unitarias, porque limpian la base antes de cada prueba.
