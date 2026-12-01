# SMS con Twilio y tareas programadas desde GitHub Actions

**Estado:** aceptada · **Fecha:** 2026-11-19

Los clientes reciben por SMS un **recordatorio** un día antes de la fecha de
devolución y un **aviso de vencimiento** cuando el alquiler vence. El personal ve
los alquileres vencidos en el dashboard, sin SMS.

## Decisión

- El módulo `notificaciones` define un _adapter_ `EnviadorSms` con dos
  implementaciones: **Twilio** en producción y **consola** (escribe en el log) en
  desarrollo y pruebas.
- Un workflow programado de **GitHub Actions** llama cada hora a
  `POST /api/tareas/recordatorios` con una clave secreta.
- Cada SMS se registra con una clave única por (línea de alquiler, tipo), para
  que una ejecución repetida no envíe dos veces el mismo mensaje. Si Twilio
  falla, el registro se elimina y se reintenta en la siguiente ejecución.

## Opciones consideradas

- **`node-cron` dentro del servidor:** no se ejecuta mientras Render tiene el
  servicio dormido ([ADR 0005](0005-despliegue-en-una-sola-url.md)).
- **Cron Job de Render:** es de pago.
- **`pg_cron` en la base de datos:** no puede llamar a Twilio.
- **Email o WhatsApp:** se eligió el SMS como único canal.

## Consecuencias

La cuenta de prueba de Twilio solo envía a números verificados, suficiente para
la demostración.
