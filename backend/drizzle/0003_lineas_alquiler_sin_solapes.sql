-- Escrita a mano: Drizzle no modela restricciones de exclusión (ADR 0004).
-- Un equipo no puede estar en dos líneas reservadas o entregadas con días en
-- común. El rango '[]' incluye la fecha de fin: una línea que termina el día 10
-- choca con otra que empieza el 10, pero no con una que empieza el 11.
-- btree_gist (migración 0000) permite combinar la igualdad del equipo con el
-- solape de fechas en el mismo índice GiST.
ALTER TABLE "lineas_alquiler" ADD CONSTRAINT "lineas_alquiler_sin_solapes"
  EXCLUDE USING gist (
    "equipo_id" WITH =,
    daterange("fecha_inicio", "fecha_fin", '[]') WITH &&
  )
  WHERE ("estado" IN ('reservada', 'entregada'));
