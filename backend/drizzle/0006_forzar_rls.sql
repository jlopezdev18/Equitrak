-- Escrita a mano: Drizzle no genera FORCE ROW LEVEL SECURITY (ADR 0015).
-- Sin FORCE, el dueño de las tablas se salta las políticas de 0005_politicas_rls.
-- Con FORCE también se le aplican, salvo que sea superusuario o tenga BYPASSRLS,
-- como hoy el rol de la API en local, en la CI y en Neon.
ALTER TABLE "historial_estado" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pagos" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "lineas_factura" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "facturas" FORCE ROW LEVEL SECURITY;
