CREATE TYPE "public"."metodo_pago" AS ENUM('efectivo', 'transferencia');--> statement-breakpoint
CREATE TYPE "public"."tipo_mantenimiento" AS ENUM('preventiva', 'correctiva');--> statement-breakpoint
CREATE TYPE "public"."tipo_notificacion" AS ENUM('recordatorio', 'aviso_vencimiento');--> statement-breakpoint
CREATE TABLE "facturas" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "facturas_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"numero" integer NOT NULL,
	"alquiler_id" integer NOT NULL,
	"cliente_id" integer NOT NULL,
	"fecha_emision" date NOT NULL,
	"subtotal" numeric(12, 2) NOT NULL,
	"tasa_isv" numeric(5, 4) NOT NULL,
	"isv" numeric(12, 2) NOT NULL,
	"total" numeric(12, 2) NOT NULL,
	"emitida_por" integer NOT NULL,
	"anulada_en" timestamp with time zone,
	"anulada_por" integer,
	"motivo_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "facturas_numero_unique" UNIQUE("numero"),
	CONSTRAINT "facturas_alquiler_id_unique" UNIQUE("alquiler_id"),
	CONSTRAINT "facturas_numero_positivo" CHECK ("facturas"."numero" > 0),
	CONSTRAINT "facturas_total_cuadra" CHECK ("facturas"."total" = "facturas"."subtotal" + "facturas"."isv"),
	CONSTRAINT "facturas_tasa_isv_valida" CHECK ("facturas"."tasa_isv" between 0 and 1),
	CONSTRAINT "facturas_importes_no_negativos" CHECK ("facturas"."subtotal" >= 0 and "facturas"."isv" >= 0),
	CONSTRAINT "facturas_anulacion_completa" CHECK (num_nulls("facturas"."anulada_en", "facturas"."anulada_por", "facturas"."motivo_anulacion") in (0, 3))
);
--> statement-breakpoint
CREATE TABLE "lineas_factura" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "lineas_factura_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"factura_id" integer NOT NULL,
	"linea_alquiler_id" integer NOT NULL,
	"descripcion" text NOT NULL,
	"dias" integer NOT NULL,
	"tarifa_diaria" numeric(12, 2) NOT NULL,
	"cargo_por_retraso" numeric(12, 2) NOT NULL,
	"importe" numeric(12, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lineas_factura_linea_alquiler_id_unique" UNIQUE("linea_alquiler_id"),
	CONSTRAINT "lineas_factura_dias_positivos" CHECK ("lineas_factura"."dias" > 0),
	CONSTRAINT "lineas_factura_importes_no_negativos" CHECK ("lineas_factura"."tarifa_diaria" > 0 and "lineas_factura"."cargo_por_retraso" >= 0),
	CONSTRAINT "lineas_factura_importe_cuadra" CHECK ("lineas_factura"."importe" = "lineas_factura"."dias" * "lineas_factura"."tarifa_diaria" + "lineas_factura"."cargo_por_retraso")
);
--> statement-breakpoint
CREATE TABLE "numeracion_facturas" (
	"id" smallint PRIMARY KEY NOT NULL,
	"ultimo_numero" integer NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "numeracion_facturas_fila_unica" CHECK ("numeracion_facturas"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "pagos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "pagos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"factura_id" integer NOT NULL,
	"fecha" date NOT NULL,
	"monto" numeric(12, 2) NOT NULL,
	"metodo" "metodo_pago" NOT NULL,
	"registrado_por" integer NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pagos_monto_positivo" CHECK ("pagos"."monto" > 0)
);
--> statement-breakpoint
CREATE TABLE "ordenes_mantenimiento" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "ordenes_mantenimiento_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"equipo_id" integer NOT NULL,
	"tipo" "tipo_mantenimiento" NOT NULL,
	"descripcion" text NOT NULL,
	"costo" numeric(12, 2),
	"fecha_apertura" date NOT NULL,
	"fecha_cierre" date,
	"abierta_por" integer NOT NULL,
	"cerrada_por" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ordenes_costo_no_negativo" CHECK ("ordenes_mantenimiento"."costo" >= 0),
	CONSTRAINT "ordenes_cierre_posterior" CHECK ("ordenes_mantenimiento"."fecha_cierre" >= "ordenes_mantenimiento"."fecha_apertura"),
	CONSTRAINT "ordenes_cierre_completo" CHECK (case when "ordenes_mantenimiento"."fecha_cierre" is null
        then "ordenes_mantenimiento"."cerrada_por" is null
        else "ordenes_mantenimiento"."cerrada_por" is not null and "ordenes_mantenimiento"."costo" is not null
      end)
);
--> statement-breakpoint
CREATE TABLE "notificaciones_enviadas" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "notificaciones_enviadas_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"linea_alquiler_id" integer NOT NULL,
	"tipo" "tipo_notificacion" NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notificaciones_enviadas_linea_tipo_unique" UNIQUE("linea_alquiler_id","tipo")
);
--> statement-breakpoint
ALTER TABLE "facturas" ADD CONSTRAINT "facturas_alquiler_id_alquileres_id_fk" FOREIGN KEY ("alquiler_id") REFERENCES "public"."alquileres"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturas" ADD CONSTRAINT "facturas_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturas" ADD CONSTRAINT "facturas_emitida_por_personal_id_fk" FOREIGN KEY ("emitida_por") REFERENCES "public"."personal"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturas" ADD CONSTRAINT "facturas_anulada_por_personal_id_fk" FOREIGN KEY ("anulada_por") REFERENCES "public"."personal"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lineas_factura" ADD CONSTRAINT "lineas_factura_factura_id_facturas_id_fk" FOREIGN KEY ("factura_id") REFERENCES "public"."facturas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lineas_factura" ADD CONSTRAINT "lineas_factura_linea_alquiler_id_lineas_alquiler_id_fk" FOREIGN KEY ("linea_alquiler_id") REFERENCES "public"."lineas_alquiler"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_factura_id_facturas_id_fk" FOREIGN KEY ("factura_id") REFERENCES "public"."facturas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_registrado_por_personal_id_fk" FOREIGN KEY ("registrado_por") REFERENCES "public"."personal"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ordenes_mantenimiento" ADD CONSTRAINT "ordenes_mantenimiento_equipo_id_equipos_id_fk" FOREIGN KEY ("equipo_id") REFERENCES "public"."equipos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ordenes_mantenimiento" ADD CONSTRAINT "ordenes_mantenimiento_abierta_por_personal_id_fk" FOREIGN KEY ("abierta_por") REFERENCES "public"."personal"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ordenes_mantenimiento" ADD CONSTRAINT "ordenes_mantenimiento_cerrada_por_personal_id_fk" FOREIGN KEY ("cerrada_por") REFERENCES "public"."personal"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificaciones_enviadas" ADD CONSTRAINT "notificaciones_enviadas_linea_alquiler_id_lineas_alquiler_id_fk" FOREIGN KEY ("linea_alquiler_id") REFERENCES "public"."lineas_alquiler"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "facturas_cliente_id_idx" ON "facturas" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "lineas_factura_factura_id_idx" ON "lineas_factura" USING btree ("factura_id");--> statement-breakpoint
CREATE INDEX "pagos_factura_id_idx" ON "pagos" USING btree ("factura_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ordenes_una_abierta_por_equipo" ON "ordenes_mantenimiento" USING btree ("equipo_id") WHERE "ordenes_mantenimiento"."fecha_cierre" is null;--> statement-breakpoint
CREATE INDEX "ordenes_equipo_id_idx" ON "ordenes_mantenimiento" USING btree ("equipo_id");