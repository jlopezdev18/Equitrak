CREATE TYPE "public"."estado_linea" AS ENUM('reservada', 'entregada', 'devuelta', 'cancelada');--> statement-breakpoint
CREATE TABLE "alquileres" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "alquileres_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"cliente_id" integer NOT NULL,
	"obra" text NOT NULL,
	"registrado_por" integer NOT NULL,
	"cancelado_en" timestamp with time zone,
	"cancelado_por" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alquileres_cancelacion_completa" CHECK (("alquileres"."cancelado_en" is null) = ("alquileres"."cancelado_por" is null))
);
--> statement-breakpoint
CREATE TABLE "lineas_alquiler" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "lineas_alquiler_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"alquiler_id" integer NOT NULL,
	"equipo_id" integer NOT NULL,
	"fecha_inicio" date NOT NULL,
	"fecha_fin" date NOT NULL,
	"tarifa_diaria" numeric(12, 2) NOT NULL,
	"estado" "estado_linea" DEFAULT 'reservada' NOT NULL,
	"fecha_entrega" date,
	"fecha_devolucion" date,
	"cargo_por_retraso" numeric(12, 2),
	"devuelta_con_danos" boolean,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lineas_alquiler_fechas_ordenadas" CHECK ("lineas_alquiler"."fecha_fin" >= "lineas_alquiler"."fecha_inicio"),
	CONSTRAINT "lineas_alquiler_tarifa_positiva" CHECK ("lineas_alquiler"."tarifa_diaria" > 0),
	CONSTRAINT "lineas_alquiler_entrega_coherente" CHECK (("lineas_alquiler"."estado" in ('entregada', 'devuelta')) = ("lineas_alquiler"."fecha_entrega" is not null)),
	CONSTRAINT "lineas_alquiler_devolucion_coherente" CHECK (case when "lineas_alquiler"."estado" = 'devuelta'
        then "lineas_alquiler"."fecha_devolucion" is not null and "lineas_alquiler"."cargo_por_retraso" is not null and "lineas_alquiler"."devuelta_con_danos" is not null
        else "lineas_alquiler"."fecha_devolucion" is null and "lineas_alquiler"."cargo_por_retraso" is null and "lineas_alquiler"."devuelta_con_danos" is null
      end),
	CONSTRAINT "lineas_alquiler_devolucion_posterior" CHECK ("lineas_alquiler"."fecha_devolucion" >= "lineas_alquiler"."fecha_entrega"),
	CONSTRAINT "lineas_alquiler_cargo_no_negativo" CHECK ("lineas_alquiler"."cargo_por_retraso" >= 0)
);
--> statement-breakpoint
ALTER TABLE "alquileres" ADD CONSTRAINT "alquileres_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alquileres" ADD CONSTRAINT "alquileres_registrado_por_personal_id_fk" FOREIGN KEY ("registrado_por") REFERENCES "public"."personal"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alquileres" ADD CONSTRAINT "alquileres_cancelado_por_personal_id_fk" FOREIGN KEY ("cancelado_por") REFERENCES "public"."personal"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lineas_alquiler" ADD CONSTRAINT "lineas_alquiler_alquiler_id_alquileres_id_fk" FOREIGN KEY ("alquiler_id") REFERENCES "public"."alquileres"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lineas_alquiler" ADD CONSTRAINT "lineas_alquiler_equipo_id_equipos_id_fk" FOREIGN KEY ("equipo_id") REFERENCES "public"."equipos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "alquileres_cliente_id_idx" ON "alquileres" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "lineas_alquiler_alquiler_id_idx" ON "lineas_alquiler" USING btree ("alquiler_id");--> statement-breakpoint
CREATE INDEX "lineas_alquiler_estado_fecha_fin_idx" ON "lineas_alquiler" USING btree ("estado","fecha_fin");