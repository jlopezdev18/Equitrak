-- btree_gist permite combinar el id del equipo (igualdad) con un daterange
-- (solape) en la restricción de exclusión contra alquileres solapados (ADR 0004).
CREATE EXTENSION IF NOT EXISTS btree_gist;
