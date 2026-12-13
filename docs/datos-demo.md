# Datos de demostración

`npm run seed:demo` carga datos inventados para mostrar Equitrak: personal,
categorías, equipos en todos sus estados, clientes, alquileres, facturas y
órdenes de mantenimiento. Lo ejecuta `backend/src/scripts/sembrar-demo.ts` con
la función `cargarDemo` de `datos-demo.ts` (JOS-63).

## Qué carga

| Datos      | Cantidad | Detalle                                                                                 |
| ---------- | -------- | --------------------------------------------------------------------------------------- |
| Personal   | 3        | El admin que registra las operaciones, un empleado aprobado y un admin pendiente.       |
| Categorías | 5        | Movimiento de tierra, Compactación, Concreto, Elevación y Energía y bombeo.             |
| Equipos    | 20       | Tarifas diarias de L 450.00 a L 8,500.00. Dos quedan fuera de servicio, en el «Taller». |
| Clientes   | 10       | Cinco empresas y cinco personas, con documentos, direcciones y teléfonos inventados.    |
| Alquileres | 10       | Uno por cliente, en todos los estados. Ver la tabla siguiente.                          |
| Facturas   | 4        | Una por alquiler devuelto: una pagada, una con saldo, una sin pagos y una anulada.      |
| Pagos      | 2        | El total de una factura y la mitad de otra.                                             |
| Órdenes    | 3        | Dos abiertas y una cerrada hoy con un coste de L 1,850.00.                              |

Todo se crea con los `service` de cada módulo, a través de su `index.ts`
([ADR 0001](adr/0001-monolito-modular.md)), igual que desde la API. Así se
respetan la restricción de solapes, el historial de estados y la numeración de
facturas.

### Alquileres

Las fechas se calculan respecto al día en que se ejecuta el script (H es hoy en
Tegucigalpa), así que la demo siempre tiene reservas futuras, entregas y
devoluciones de hoy y de mañana, y alquileres vencidos.

| Cliente                            | Equipos y fechas                           | Estado y factura                                                            |
| ---------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------- |
| Constructora Valle Sula            | EXC-001 de H+2 a H+9; COM-001 de H+3 a H+6 | Reservado, con líneas de fechas distintas.                                  |
| Inversiones y Obras Morazán        | ENE-002 de H-8 a H-2; CON-004 de H-8 a H-1 | Entregado y vencido. Recibe el aviso de vencimiento.                        |
| Ingeniería Atlántida               | RET-002 y COM-002 de H-6 a H               | Devuelto. Factura pagada por transferencia.                                 |
| Desarrollos Comayagua              | EXC-002 de H-7 a H-2                       | Devuelto con 2 días de retraso. Factura con la mitad pagada en efectivo.    |
| Municipalidad de Villanueva (demo) | COM-003 de H-3 a H                         | Devuelto. Factura anulada.                                                  |
| María Fernanda Rivera              | ELE-001 de H-3 a H+1                       | Entregado. Vence mañana y recibe el recordatorio.                           |
| Juan Carlos Mejía                  | ELE-002 de H-2 a H; CON-001 de H+1 a H+4   | Entregado en parte: ELE-002 se devuelve hoy y CON-001 se entrega mañana.    |
| Ana Lucía Paz                      | ENE-001 de H-4 a H                         | Devuelto con daños: el generador queda en mantenimiento. Factura sin pagos. |
| Luis Alberto Castillo              | CON-002 de H+5 a H+8                       | Cancelado.                                                                  |
| Rosa Elena Zelaya                  | RET-001 de H a H+4                         | Reservado. Se entrega hoy.                                                  |

Las entregas y las devoluciones se registran el día en que se ejecuta el script,
porque los `service` usan la fecha de hoy. Por eso todas las facturas, los pagos
y el cierre de la orden caen en el mes actual. Las reservas que ya empezaron se
piden directamente al `service`, como si se hubieran hecho días atrás: la regla
de no reservar en el pasado es del formulario (`reservaSchema`).

### Estado de los equipos al terminar

| Estado            | Equipos                                                                          |
| ----------------- | -------------------------------------------------------------------------------- |
| Disponible        | 12, entre ellos EXC-001, COM-001, CON-001 y RET-001, que se ven como reservados. |
| Alquilado         | ENE-002, CON-004, ELE-001 y ELE-002.                                             |
| En mantenimiento  | ENE-001, con una orden correctiva, y COM-004, con una preventiva.                |
| Fuera de servicio | MIN-001 y ELE-003, en el «Taller».                                               |

ENE-004 tuvo una orden preventiva que se cerró hoy, así que vuelve a estar
disponible y su coste aparece en el reporte de mantenimiento.

## Cuentas del personal

Las contraseñas son de demostración y públicas: nunca las use en una base con
datos reales.

| Correo                       | Teléfono       | Contraseña            | Estado                                                                    |
| ---------------------------- | -------------- | --------------------- | ------------------------------------------------------------------------- |
| `admin.demo@example.com`     | `+50400000001` | Ninguna conocida      | Admin aprobado. Registra las operaciones de la demo y firma su historial. |
| `empleado.demo@example.com`  | `+50400000002` | `demo-empleado-2026`  | Empleado aprobado. Inicia sesión con el correo o con el teléfono.         |
| `pendiente.demo@example.com` | `+50400000003` | `demo-pendiente-2026` | Admin pendiente, como queda el registro. Otro admin lo aprueba o rechaza. |

El empleado se crea como lo haría un admin desde Personal, y la cuenta pendiente,
como el formulario de registro (JOS-73).

La contraseña de `admin.demo@example.com` es aleatoria y no se guarda en ningún
sitio, así que nadie inicia sesión con esa cuenta. Para entrar como admin y ver
los reportes, cree antes el primer admin con `npm run seed:admin` y las variables
`ADMIN_*` ([ADR 0006](adr/0006-sesiones-en-servidor.md)).

## Ejecutarlo

Desde la raíz, con `DATABASE_URL` en `backend/.env` o en el entorno:

```bash
npm run db:migrate   # El script necesita el esquema al día
npm run seed:admin   # Opcional: el admin con el que iniciará sesión
npm run seed:demo
```

Al terminar muestra cuántas filas nuevas creó en cada tabla. Se puede repetir:
lo que ya existe no se vuelve a crear, y la segunda ejecución muestra todo en 0.
Se reconoce por:

- el correo de cada cuenta;
- el nombre de la categoría, sin distinguir mayúsculas;
- el código interno o la serie del equipo;
- el documento del cliente;
- un cliente de la demo que ya tiene algún alquiler;
- un equipo de la demo que ya tiene alguna orden.

Si una ejecución falla a medias, vuelva a ejecutarlo. Un alquiler que quedó a
medias no se completa, porque su cliente ya tiene uno; para empezar de cero, use
una base o una branch nueva.

Si lo ejecuta otro día sobre la misma base, no crea alquileres nuevos: las
fechas siguen siendo las del primer día. Para tener otra vez reservas de hoy y
de mañana, cárguelo en una base o una branch nueva.

## En una branch de Neon

Una branch de Neon es una copia de la base que se crea al instante
([ADR 0003](adr/0003-postgresql-en-neon.md)). Así la demo no toca los datos de
la branch principal.

1. En el panel de Neon, abra **Branches → New branch** y créela desde la branch
   principal, por ejemplo con el nombre `demo`. Con la CLI:
   `neonctl branches create --name demo`.
2. Copie su cadena de conexión desde **Connect** (o con
   `neonctl connection-string demo`). Sirven tanto la directa como la _pooled_.
3. Desde la raíz, ejecute los tres comandos con esa cadena:

   ```bash
   DATABASE_URL='postgresql://…/equitrak?sslmode=require' npm run db:migrate
   DATABASE_URL='postgresql://…/equitrak?sslmode=require' npm run seed:admin
   DATABASE_URL='postgresql://…/equitrak?sslmode=require' npm run seed:demo
   ```

   `seed:admin` también necesita las variables `ADMIN_*`.

4. Para empezar de cero, use **Reset from parent** en la branch o bórrela y
   créela otra vez.

Una branch creada desde la principal copia también sus datos: la demo se añade
a ellos sin duplicar lo que coincida. Compruebe siempre que `DATABASE_URL`
apunta a la branch de demo y no a la de producción antes de ejecutar el script.

## Teléfonos y mensajes

Todos los teléfonos de la demo, de clientes y de personal, tienen la forma
`+504 0000-XXXX`. Ningún número de Honduras empieza por 0000, así que un mensaje
a uno de ellos no llega a ninguna persona real.

Dos clientes de la demo reciben mensajes de la tarea de recordatorios
([ADR 0017](adr/0017-whatsapp-con-twilio-y-plantillas.md)): Inversiones y Obras
Morazán, el aviso de vencimiento, y María Fernanda Rivera, el recordatorio de
que su alquiler vence mañana.

- En local y en una branch de pruebas, use `MENSAJES_PROVEEDOR=consola`: los
  mensajes solo se escriben en el log.
- Para ver un mensaje real por WhatsApp, una el número al sandbox de Twilio
  (`join <palabra>`) y cargue la demo con ese número en `DEMO_TELEFONO`:

  ```bash
  DEMO_TELEFONO='9999-0000' npm run seed:demo
  ```

  Los dos clientes que reciben mensajes se registran con ese teléfono; el resto
  sigue con números ficticios. `DEMO_TELEFONO` solo cuenta al registrar a esos
  clientes: si ya existen, cambie su teléfono desde la vista Clientes.

- Con `MENSAJES_PROVEEDOR=twilio` y sin `DEMO_TELEFONO`, los envíos a los
  números ficticios fallan y la tarea los reintenta cada hora.
- No escriba números reales en `datos-demo.ts`: el script es público en el
  repositorio.
