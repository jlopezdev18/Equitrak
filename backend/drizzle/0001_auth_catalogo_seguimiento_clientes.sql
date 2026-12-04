CREATE TYPE "public"."estado_cuenta" AS ENUM('pendiente', 'aprobada');--> statement-breakpoint
CREATE TYPE "public"."rol" AS ENUM('admin', 'empleado');--> statement-breakpoint
CREATE TYPE "public"."tipo_cliente" AS ENUM('persona', 'empresa');--> statement-breakpoint
CREATE TYPE "public"."estado_fisico" AS ENUM('disponible', 'alquilado', 'en_mantenimiento', 'fuera_de_servicio');--> statement-breakpoint
CREATE TABLE "personal" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "personal_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nombre_completo" text NOT NULL,
	"correo" text NOT NULL,
	"telefono" text NOT NULL,
	"rol" "rol" DEFAULT 'empleado' NOT NULL,
	"estado_cuenta" "estado_cuenta" DEFAULT 'pendiente' NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"hash_contrasena" text NOT NULL,
	"debe_cambiar_contrasena" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "personal_correo_unique" UNIQUE("correo"),
	CONSTRAINT "personal_correo_normalizado" CHECK ("personal"."correo" = lower(btrim("personal"."correo")))
);
--> statement-breakpoint
CREATE TABLE "sesiones" (
	"id" "bytea" PRIMARY KEY NOT NULL,
	"personal_id" integer NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	"recordarme" boolean NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categorias" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "categorias_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nombre" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "equipos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "equipos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"categoria_id" integer NOT NULL,
	"codigo_interno" text NOT NULL,
	"numero_serie" text NOT NULL,
	"nombre" text NOT NULL,
	"tarifa_diaria" numeric(12, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "equipos_codigo_interno_unique" UNIQUE("codigo_interno"),
	CONSTRAINT "equipos_numero_serie_unique" UNIQUE("numero_serie"),
	CONSTRAINT "equipos_tarifa_positiva" CHECK ("equipos"."tarifa_diaria" > 0)
);
--> statement-breakpoint
CREATE TABLE "clientes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "clientes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nombre" text NOT NULL,
	"tipo" "tipo_cliente" NOT NULL,
	"documento" text NOT NULL,
	"telefono" text NOT NULL,
	"direccion" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clientes_documento_unique" UNIQUE("documento"),
	CONSTRAINT "clientes_telefono_e164" CHECK ("clientes"."telefono" ~ '^\+[1-9][0-9]{7,14}$')
);
--> statement-breakpoint
CREATE TABLE "estados_equipo" (
	"equipo_id" integer PRIMARY KEY NOT NULL,
	"estado_fisico" "estado_fisico" NOT NULL,
	"ubicacion_declarada" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "historial_estado" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "historial_estado_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"equipo_id" integer NOT NULL,
	"estado_anterior" "estado_fisico",
	"estado_nuevo" "estado_fisico" NOT NULL,
	"ubicacion" text NOT NULL,
	"nota" text,
	"personal_id" integer NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_personal_id_personal_id_fk" FOREIGN KEY ("personal_id") REFERENCES "public"."personal"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipos" ADD CONSTRAINT "equipos_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estados_equipo" ADD CONSTRAINT "estados_equipo_equipo_id_equipos_id_fk" FOREIGN KEY ("equipo_id") REFERENCES "public"."equipos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historial_estado" ADD CONSTRAINT "historial_estado_equipo_id_equipos_id_fk" FOREIGN KEY ("equipo_id") REFERENCES "public"."equipos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historial_estado" ADD CONSTRAINT "historial_estado_personal_id_personal_id_fk" FOREIGN KEY ("personal_id") REFERENCES "public"."personal"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sesiones_personal_id_idx" ON "sesiones" USING btree ("personal_id");--> statement-breakpoint
CREATE UNIQUE INDEX "categorias_nombre_unico" ON "categorias" USING btree (lower("nombre"));--> statement-breakpoint
CREATE INDEX "equipos_categoria_id_idx" ON "equipos" USING btree ("categoria_id");--> statement-breakpoint
CREATE INDEX "historial_estado_equipo_fecha_idx" ON "historial_estado" USING btree ("equipo_id","creado_en" DESC NULLS LAST);