# Pruebas de integración contra PostgreSQL real

**Estado:** aceptada · **Fecha:** 2026-11-19

Las pruebas del backend llaman a la API completa con **Supertest** contra una
**PostgreSQL real**: en local con `docker compose` y en GitHub Actions como
_service container_. Las pruebas unitarias se reservan para lógica pura, como el
cálculo del cargo por retraso o del estado mostrado.

## Opciones consideradas

- **Mocks del `repository`:** no comprobarían la restricción contra solapes, las
  transacciones de entrega y devolución ni las consultas de los reportes, que es
  donde están los riesgos.
- **Base de datos en memoria (pg-mem):** no soporta `btree_gist` ni las
  restricciones de exclusión.

## Consecuencias

Para ejecutar las pruebas del backend en local hace falta Docker. Cada prueba
parte de una base de datos limpia.
