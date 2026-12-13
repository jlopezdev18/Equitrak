# Esquema de la base de datos de Equitrak

Tablas, columnas, relaciones y restricciones de la base de PostgreSQL. Las
convenciones que siguen todas las tablas están en el
[ADR 0015](../adr/0015-convenciones-del-esquema.md). Los términos vienen de
[CONTEXT.md](../../CONTEXT.md) y las clases del dominio, de [uml.md](uml.md).

Cada módulo define sus tablas en `backend/src/modules/<modulo>/schema.ts` y es
el único que las lee y las escribe ([ADR 0001](../adr/0001-monolito-modular.md)).
El módulo `reportes` no tiene tablas: pide a los demás sus agregados.

| Módulo           | Tablas                                                                    |
| ---------------- | ------------------------------------------------------------------------- |
| `auth`           | `personal`, `sesiones`                                                    |
| `catalogo`       | `categorias`, `equipos`                                                   |
| `seguimiento`    | `estados_equipo`, `historial_estado`                                      |
| `clientes`       | `clientes`                                                                |
| `alquileres`     | `alquileres`, `lineas_alquiler`                                           |
| `facturacion`    | `facturas`, `lineas_factura`, `pagos`, `numeracion_facturas`, `tasas_isv` |
| `mantenimiento`  | `ordenes_mantenimiento`                                                   |
| `notificaciones` | `notificaciones_enviadas`                                                 |

## 1. Diagrama entidad-relación

Las columnas `creado_en` y las referencias a `personal` que indican quién hizo
cada acción (`registrado_por`, `emitida_por`, etc.) se omiten en el diagrama.
Aparecen en la sección de cada módulo.

```mermaid
erDiagram
  personal ||--o{ sesiones : "tiene"
  categorias ||--o{ equipos : "agrupa"
  equipos ||--|| estados_equipo : "estado actual"
  equipos ||--o{ historial_estado : "historial"
  personal ||--o{ historial_estado : "registra"
  clientes ||--o{ alquileres : "solicita"
  personal ||--o{ alquileres : "registra"
  alquileres ||--|{ lineas_alquiler : "contiene"
  equipos ||--o{ lineas_alquiler : "se alquila en"
  alquileres ||--o| facturas : "genera"
  clientes ||--o{ facturas : "recibe"
  facturas ||--|{ lineas_factura : "detalla"
  lineas_alquiler ||--o| lineas_factura : "se factura en"
  facturas ||--o{ pagos : "recibe"
  personal ||--o{ tasas_isv : "fija"
  equipos ||--o{ ordenes_mantenimiento : "recibe"
  lineas_alquiler ||--o{ notificaciones_enviadas : "origina"

  personal {
    integer id PK
    text nombre_completo
    text correo UK "opcional en empleados; en minúsculas y sin espacios externos"
    text telefono UK "único según telefono_digitos"
    rol rol
    estado_cuenta estado_cuenta
    boolean activo
    text hash_contrasena "argon2id, formato PHC"
    boolean debe_cambiar_contrasena
  }
  sesiones {
    bytea id PK "SHA-256 del token"
    integer personal_id FK
    timestamptz expira_en
    boolean recordarme
  }
  categorias {
    integer id PK
    text nombre UK "sin distinguir mayúsculas"
  }
  equipos {
    integer id PK
    integer categoria_id FK
    text codigo_interno UK
    text numero_serie UK
    text nombre
    numeric tarifa_diaria
  }
  estados_equipo {
    integer equipo_id PK, FK
    estado_fisico estado_fisico
    text ubicacion_declarada
  }
  historial_estado {
    integer id PK
    integer equipo_id FK
    estado_fisico estado_anterior "NULL en el alta"
    estado_fisico estado_nuevo
    text ubicacion
    text nota
    integer personal_id FK
  }
  clientes {
    integer id PK
    text nombre
    tipo_cliente tipo
    text documento UK
    text telefono "E.164"
    text direccion
    boolean activo
  }
  alquileres {
    integer id PK
    integer cliente_id FK
    text obra
    integer registrado_por FK
    timestamptz cancelado_en
  }
  lineas_alquiler {
    integer id PK
    integer alquiler_id FK
    integer equipo_id FK
    date fecha_inicio
    date fecha_fin
    numeric tarifa_diaria "copia de la del equipo"
    estado_linea estado
    date fecha_entrega
    date fecha_devolucion
    numeric cargo_por_retraso
    boolean devuelta_con_danos
  }
  facturas {
    integer id PK
    integer numero UK "se muestra como EQ-000123"
    integer alquiler_id FK, UK
    integer cliente_id FK
    date fecha_emision
    numeric subtotal
    numeric tasa_isv
    numeric isv
    numeric total
    timestamptz anulada_en
    text motivo_anulacion
  }
  lineas_factura {
    integer id PK
    integer factura_id FK
    integer linea_alquiler_id FK, UK
    text descripcion
    integer dias
    numeric tarifa_diaria
    numeric cargo_por_retraso
    numeric importe
  }
  pagos {
    integer id PK
    integer factura_id FK
    date fecha
    numeric monto
    metodo_pago metodo
  }
  numeracion_facturas {
    smallint id PK "siempre 1"
    integer ultimo_numero
  }
  tasas_isv {
    integer id PK
    numeric tasa "la vigente es la última"
    integer registrada_por FK
  }
  ordenes_mantenimiento {
    integer id PK
    integer equipo_id FK
    tipo_mantenimiento tipo
    text descripcion
    numeric costo
    date fecha_apertura
    date fecha_cierre
  }
  notificaciones_enviadas {
    integer id PK
    integer linea_alquiler_id FK
    tipo_notificacion tipo
    timestamptz creado_en "momento del envío"
  }
```

## 2. Enums

| Enum                 | Valores                                                            | Módulo           |
| -------------------- | ------------------------------------------------------------------ | ---------------- |
| `rol`                | `admin`, `empleado`                                                | `auth`           |
| `estado_cuenta`      | `pendiente`, `aprobada`                                            | `auth`           |
| `estado_fisico`      | `disponible`, `alquilado`, `en_mantenimiento`, `fuera_de_servicio` | `seguimiento`    |
| `tipo_cliente`       | `persona`, `empresa`                                               | `clientes`       |
| `estado_linea`       | `reservada`, `entregada`, `devuelta`, `cancelada`                  | `alquileres`     |
| `metodo_pago`        | `efectivo`, `transferencia`                                        | `facturacion`    |
| `tipo_mantenimiento` | `preventiva`, `correctiva`                                         | `mantenimiento`  |
| `tipo_notificacion`  | `recordatorio`, `aviso_vencimiento`                                | `notificaciones` |

El estado del alquiler (`reservado`, `entregado`, `devuelto`, `cancelado`) no se
guarda: se deduce de sus líneas y de `cancelado_en` ([ADR 0013](../adr/0013-entrega-y-devolucion-por-linea.md)).
El estado mostrado «reservado» de un equipo tampoco se guarda
([ADR 0008](../adr/0008-estado-fisico-y-reservado-calculado.md)).

## 3. Restricciones e índices por módulo

Todas las tablas tienen `creado_en timestamptz NOT NULL DEFAULT now()` y todas
las llaves foráneas usan `ON DELETE RESTRICT`.

Las políticas RLS de `historial_estado`, `facturas`, `lineas_factura` y `pagos`
están habilitadas y forzadas. Se aplican a la API, que se conecta con el rol
`equitrak_api`, sin `BYPASSRLS`. Las migraciones usan el rol dueño, que se las
salta ([ADR 0015](../adr/0015-convenciones-del-esquema.md)).

### `auth`

**`personal`**: miembros del personal. El registro crea una cuenta pendiente de
admin, y los empleados los crea un admin
([ADR 0006](../adr/0006-sesiones-en-servidor.md) y
[ADR 0018](../adr/0018-ingreso-con-correo-o-telefono.md)).

- `correo` es `UNIQUE` y un `CHECK (correo = lower(btrim(correo)))` obliga a
  guardarlo normalizado. Es opcional para los empleados; el
  `CHECK personal_admin_con_correo` lo exige a los admins.
- `telefono` se guarda tal como se escribió y es único según sus dígitos: el
  índice único `personal_telefono_unique` usa la función `IMMUTABLE`
  `telefono_digitos`, que quita lo que no es dígito y el 504 inicial de un
  número de 11 dígitos. El inicio de sesión busca con la misma función. La
  función se crea a mano en la migración 0010, porque `drizzle-kit` no la
  gestiona.
- `rol` es `empleado` y `estado_cuenta` es `pendiente` por defecto; `activo` es
  `true` y `debe_cambiar_contrasena` es `false` por defecto.
- Rechazar una cuenta pendiente la marca como inactiva; nunca se borra.

**`sesiones`**: una fila por sesión iniciada.

- `id` es el SHA-256 del token que va en la cookie; el token no se guarda.
- Índice en `personal_id`, para borrar todas las sesiones de un miembro al
  desactivarlo o generarle una contraseña temporal.
- Es la única tabla, junto con `notificaciones_enviadas`, cuyas filas se borran.

### `catalogo`

**`categorias`**: índice único sobre `lower(nombre)`.

**`equipos`**:

- `codigo_interno` y `numero_serie` son `UNIQUE`.
- `CHECK (tarifa_diaria > 0)`.
- Índice en `categoria_id`, para filtrar por categoría.

### `seguimiento`

**`estados_equipo`**: estado físico y ubicación declarada actuales, una fila por
equipo. Se crea al dar de alta el equipo, como `disponible` en la bodega.

**`historial_estado`**: cada cambio de estado físico o de ubicación declarada.

- `personal_id` es obligatorio: siempre hay un responsable.
- Índice en `(equipo_id, creado_en DESC)`, para mostrar el historial del más
  reciente al más antiguo.
- RLS: solo `SELECT` e `INSERT`; no se edita ni se borra.

### `clientes`

**`clientes`**:

- `documento` es `UNIQUE`.
- `CHECK (telefono ~ '^\+[1-9][0-9]{7,14}$')`: formato E.164 que acepta Twilio.
  El esquema de Zod normaliza antes el número, con `+504` por defecto.
- `activo` es `true` por defecto; un cliente inactivo conserva su historial.

### `alquileres`

**`alquileres`**:

- `cancelado_en` y `cancelado_por` son nulos los dos o tienen valor los dos.
- Índice en `cliente_id`.

**`lineas_alquiler`**:

- `CHECK (fecha_fin >= fecha_inicio)` y `CHECK (tarifa_diaria > 0)`.
- `fecha_entrega` tiene valor solo si la línea está `entregada` o `devuelta`.
- `fecha_devolucion`, `cargo_por_retraso` (`>= 0`) y `devuelta_con_danos` tienen
  valor solo si está `devuelta`, y `fecha_devolucion >= fecha_entrega`.
- Restricción de exclusión contra solapes
  ([ADR 0004](../adr/0004-drizzle-y-restriccion-de-solapes.md)):
  `EXCLUDE USING gist (equipo_id WITH =, daterange(fecha_inicio, fecha_fin, '[]') WITH &&) WHERE (estado IN ('reservada', 'entregada'))`.
- Índices en `alquiler_id` y en `(estado, fecha_fin)`, para buscar los vencidos y
  los recordatorios.

### `facturacion`

**`facturas`**: una por alquiler, emitida al devolver la última línea.

- `numero` y `alquiler_id` son `UNIQUE`.
- `CHECK (numero > 0)`, `CHECK (total = subtotal + isv)`,
  `CHECK (tasa_isv BETWEEN 0 AND 1)` y subtotal e ISV no negativos.
- `anulada_en`, `anulada_por` y `motivo_anulacion` son nulos los tres o tienen
  valor los tres.
- Índice en `cliente_id`, para listar las facturas de un cliente.
- RLS: `SELECT`, `INSERT` y `UPDATE`; nunca `DELETE`.

**`numeracion_facturas`**: una sola fila con el último número emitido. Se
incrementa dentro de la transacción que emite la factura, así que los números no
tienen huecos aunque dos devoluciones lleguen a la vez:

```sql
INSERT INTO numeracion_facturas (id, ultimo_numero) VALUES (1, 1)
ON CONFLICT (id) DO UPDATE SET ultimo_numero = numeracion_facturas.ultimo_numero + 1
RETURNING ultimo_numero;
```

**`lineas_factura`**: copia de cada línea del alquiler al emitir la factura.

- `linea_alquiler_id` es `UNIQUE`: una línea se factura una sola vez.
- `CHECK (dias > 0)`, tarifa mayor que 0, cargo no negativo y
  `CHECK (importe = dias * tarifa_diaria + cargo_por_retraso)`.
- Índice en `factura_id`.
- RLS: solo `SELECT` e `INSERT`.

**`tasas_isv`**: cada tasa de ISV que fija el admin (JOS-53). La vigente es la
última fila; sin ninguna, rige el 15 %. Cada factura copia la suya al emitirse.

- `CHECK (tasa BETWEEN 0 AND 1)`.
- `registrada_por` es el admin que la fijó.
- RLS: solo `SELECT` e `INSERT`, así que los cambios de tasa quedan como
  historial.

**`pagos`**:

- `CHECK (monto > 0)`. Que no supere el saldo lo comprueba el `service`,
  bloqueando la factura con `FOR UPDATE`.
- Índice en `factura_id`.
- RLS: solo `SELECT` e `INSERT`. Los pagos de una factura anulada se conservan.

### `mantenimiento`

**`ordenes_mantenimiento`**:

- `CHECK (fecha_cierre >= fecha_apertura)` y `CHECK (costo >= 0)`.
- `fecha_cierre`, `cerrada_por` y `costo` tienen valor al cerrar la orden. El
  coste puede anotarse antes, con la orden abierta.
- Índice único parcial en `equipo_id` `WHERE fecha_cierre IS NULL`: una sola
  orden abierta por equipo.
- Índice en `equipo_id`, para mostrar todas las órdenes del equipo.

### `notificaciones`

**`notificaciones_enviadas`**:

- `UNIQUE (linea_alquiler_id, tipo)`: un mensaje de cada tipo por línea
  ([ADR 0017](../adr/0017-whatsapp-con-twilio-y-plantillas.md)).
- Si Twilio falla, la fila se borra para reintentar en la siguiente ejecución.
