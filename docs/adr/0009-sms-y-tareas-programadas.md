# ADR 0009: SMS con Twilio y tareas programadas desde GitHub Actions

**Estado:** sustituida por el [ADR 0017](0017-whatsapp-con-twilio-y-plantillas.md) ·
**Fecha:** 2026-11-19

## Contexto

Los clientes reciben por SMS un **recordatorio** un día antes de la fecha de
devolución y un **aviso de vencimiento** cuando el alquiler vence. El personal ve
los alquileres vencidos en el dashboard, sin SMS.

Enviar esos mensajes requiere una tarea que se ejecute cada hora. La API corre
como función de Vercel ([ADR 0014](0014-despliegue-en-vercel.md)), sin un
proceso permanente, y en desarrollo y pruebas no deben enviarse SMS reales.

## Decisión

- El módulo `notificaciones` define un _adapter_ `EnviadorSms` con dos
  implementaciones: **Twilio** en producción y **consola** (escribe en el log) en
  desarrollo y pruebas.
- Un workflow programado de **GitHub Actions** llama cada hora a
  `POST /api/tareas/recordatorios` con una clave secreta.
- Cada SMS se registra con una clave única por (línea de alquiler, tipo), para
  que una ejecución repetida no envíe dos veces el mismo mensaje. Si Twilio
  falla, el registro se elimina y se reintenta en la siguiente ejecución.

### Opciones consideradas

- **`node-cron` dentro del servidor:** no hay un proceso permanente donde
  programarlo.
- **Cron Jobs de Vercel:** en el plan gratuito solo se ejecutan una vez al día.
- **`pg_cron` en la base de datos:** no puede llamar a Twilio.
- **Email o WhatsApp:** se eligió el SMS como único canal.

## Consecuencias

**Positivas**

- Las pruebas y el desarrollo no envían SMS ni necesitan credenciales de Twilio.
- Repetir la tarea es seguro: la clave única evita mensajes duplicados.

**Negativas**

- La cuenta de prueba de Twilio solo envía a números verificados, suficiente
  para la demostración pero no para clientes reales.
- GitHub Actions no garantiza la hora exacta de los workflows programados; un
  recordatorio puede llegar con retraso.
- El endpoint de tareas queda expuesto en internet y depende de que la clave
  secreta no se filtre.
