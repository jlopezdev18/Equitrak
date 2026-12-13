-- Dígitos del teléfono sin el código de país de Honduras (504): «9999-0000» y
-- «+504 9999 0000» son el mismo. El índice único del teléfono y el inicio de
-- sesión la usan (JOS-73). IMMUTABLE, porque un índice solo admite funciones así.
CREATE FUNCTION telefono_digitos(telefono text) RETURNS text
	LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
	RETURN regexp_replace(regexp_replace(telefono, '\D', '', 'g'), '^504(\d{8})$', '\1');--> statement-breakpoint
ALTER TABLE "personal" ALTER COLUMN "correo" DROP NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "personal_telefono_unique" ON "personal" USING btree (telefono_digitos("telefono"));--> statement-breakpoint
ALTER TABLE "personal" ADD CONSTRAINT "personal_admin_con_correo" CHECK ("personal"."rol" <> 'admin' or "personal"."correo" is not null);