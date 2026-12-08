-- Escrita a mano: Drizzle no genera FORCE ROW LEVEL SECURITY (ADR 0015).
-- Como en 0006_forzar_rls, el dueño de las tablas también queda sujeto a las
-- políticas de tasas_isv, salvo que sea superusuario o tenga BYPASSRLS.
ALTER TABLE "tasas_isv" FORCE ROW LEVEL SECURITY;
