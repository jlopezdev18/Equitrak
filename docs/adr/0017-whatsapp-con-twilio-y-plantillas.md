# ADR 0017: WhatsApp con Twilio, plantillas y tareas programadas desde GitHub Actions

**Estado:** aceptada · **Fecha:** 2026-12-07

Sustituye al [ADR 0009](0009-sms-y-tareas-programadas.md).

## Contexto

Los clientes reciben un **recordatorio** un día antes de la fecha de fin de cada
línea entregada y un **aviso de vencimiento** cuando la línea vence. El
[ADR 0009](0009-sms-y-tareas-programadas.md) eligió enviarlos por SMS con Twilio.

En la prueba con la cuenta de Twilio, un SMS a un número hondureño quedó
`undelivered` con el aviso 30018: los operadores de Honduras exigen un Sender ID
alfanumérico prerregistrado, que Twilio estima en unas dos semanas. Cambiar de
proveedor de SMS no lo evita, porque la regla es de los operadores.

WhatsApp llega a Honduras sin ese registro y usa la misma API de Twilio
(`Messages.json`). Tiene sus propias reglas:

- Solo se puede enviar texto libre durante las 24 horas siguientes al último
  mensaje del cliente. Fuera de esa ventana, Twilio responde con el error 63016
  y hay que usar una plantilla aprobada por Meta (`ContentSid` y
  `ContentVariables`).
- El sandbox de Twilio solo entrega a números que se unieron con
  `join <palabra>`, la unión caduca a los tres días y no admite plantillas
  propias.
- Las plantillas propias requieren un remitente de WhatsApp registrado con Meta.

La API corre como función de Vercel ([ADR 0014](0014-despliegue-en-vercel.md)),
sin un proceso permanente, y en desarrollo y pruebas no deben enviarse mensajes
reales.

## Decisión

- Las notificaciones se envían por **WhatsApp con Twilio**, con `whatsapp:` y el
  número E.164 en `To` y `From`.
- El módulo `notificaciones` define un _adapter_ `EnviadorMensajes` con dos
  implementaciones: **Twilio** en producción y **consola** (escribe en el log) en
  desarrollo y pruebas.
- El adapter recibe el tipo de mensaje (recordatorio o aviso de vencimiento) y
  sus datos, no un texto. Si hay una plantilla configurada para el tipo
  (`TWILIO_PLANTILLA_RECORDATORIO`, `TWILIO_PLANTILLA_AVISO_VENCIMIENTO`), Twilio
  la envía con sus variables; si no, envía el texto equivalente. El texto de cada
  plantilla vive en el módulo y es el que se registra en Meta.
- Un workflow programado de **GitHub Actions** llama cada hora a
  `POST /api/tareas/recordatorios` con una clave secreta.
- Cada mensaje se registra con una clave única por (línea de alquiler, tipo),
  para que una ejecución repetida no envíe dos veces el mismo mensaje. Si Twilio
  falla, el registro se elimina y se reintenta en la siguiente ejecución.

### Opciones consideradas

- **SMS con un Sender ID registrado:** unas dos semanas de registro antes de
  poder entregar en Honduras.
- **Otro proveedor de SMS:** los operadores exigen el mismo registro.
- **WhatsApp solo con texto libre:** falla con el error 63016 en cuanto el cliente
  no ha escrito en las últimas 24 horas, que es el caso normal de un recordatorio.
- **WhatsApp solo con plantillas:** el sandbox no admite plantillas propias, así
  que no se podría probar hasta registrar el remitente con Meta.
- **Email:** el cliente puede no leerlo a tiempo.
- **`node-cron`, Cron Jobs de Vercel o `pg_cron`:** descartados en el ADR 0009
  por los mismos motivos: no hay proceso permanente, el plan gratuito de Vercel
  ejecuta una vez al día y la base de datos no puede llamar a Twilio.

## Consecuencias

**Positivas**

- Los mensajes llegan a números hondureños sin el registro de Sender ID.
- Las pruebas y el desarrollo no envían mensajes ni necesitan credenciales.
- Pasar del sandbox a producción solo exige configurar las plantillas, sin cambiar
  el código.
- Repetir la tarea es seguro: la clave única evita mensajes duplicados.

**Negativas**

- En el sandbox, cada cliente de la demostración debe enviar `join <palabra>` al
  número de Twilio y repetirlo a los tres días, y los recordatorios solo llegan
  dentro de las 24 horas siguientes a su último mensaje.
- Para clientes reales hay que registrar un remitente de WhatsApp con Meta y que
  aprueben las dos plantillas; el texto de cada plantilla y el del código deben
  coincidir.
- GitHub Actions no garantiza la hora exacta de los workflows programados; un
  recordatorio puede llegar con retraso.
- El endpoint de tareas queda expuesto en internet y depende de que la clave
  secreta no se filtre.
