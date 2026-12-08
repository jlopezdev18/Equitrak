CREATE TABLE "tasas_isv" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "tasas_isv_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"tasa" numeric(5, 4) NOT NULL,
	"registrada_por" integer NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tasas_isv_tasa_valida" CHECK ("tasas_isv"."tasa" between 0 and 1)
);
--> statement-breakpoint
ALTER TABLE "tasas_isv" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tasas_isv" ADD CONSTRAINT "tasas_isv_registrada_por_personal_id_fk" FOREIGN KEY ("registrada_por") REFERENCES "public"."personal"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "tasas_isv_select" ON "tasas_isv" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "tasas_isv_insert" ON "tasas_isv" AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);