ALTER TABLE "facturas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "lineas_factura" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pagos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "historial_estado" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "facturas_select" ON "facturas" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "facturas_insert" ON "facturas" AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);--> statement-breakpoint
CREATE POLICY "facturas_update" ON "facturas" AS PERMISSIVE FOR UPDATE TO public USING (true) WITH CHECK (true);--> statement-breakpoint
CREATE POLICY "lineas_factura_select" ON "lineas_factura" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "lineas_factura_insert" ON "lineas_factura" AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);--> statement-breakpoint
CREATE POLICY "pagos_select" ON "pagos" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "pagos_insert" ON "pagos" AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);--> statement-breakpoint
CREATE POLICY "historial_estado_select" ON "historial_estado" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "historial_estado_insert" ON "historial_estado" AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);