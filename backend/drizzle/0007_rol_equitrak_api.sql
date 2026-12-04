-- Escrita a mano: rol de PostgreSQL de la API (ADR 0015).
-- No es superusuario ni tiene BYPASSRLS, así que se le aplican las políticas RLS.
-- Se crea sin login y sin contraseña, que no deben estar en el repositorio. En
-- producción se le da una sola vez desde el editor SQL de Neon (README,
-- «Rol de la API»). Los roles son de todo el servidor: si ya existe, no se toca.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'equitrak_api') THEN
    CREATE ROLE equitrak_api NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
  END IF;
END
$$;--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO equitrak_api;--> statement-breakpoint
-- Sin TRUNCATE: vaciaría las tablas saltándose las políticas.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO equitrak_api;--> statement-breakpoint
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO equitrak_api;--> statement-breakpoint
-- Las tablas y secuencias que creen las migraciones siguientes reciben los mismos permisos.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO equitrak_api;--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO equitrak_api;
