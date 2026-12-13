# Guion de la demo con Playwright

**Card:** JOS-66. La prueba de aceptación recorre en la aplicación desplegada el
flujo completo que se presenta, con los datos de demo. La automatiza
[guion-demo.spec.ts](../e2e/guion-demo.spec.ts), en el workspace `e2e/` con
`@playwright/test`.

## Qué recorre

Una sola prueba con un `test.step` por paso, en este orden:

| Paso  | Qué hace                                                                                                     | Qué comprueba                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Antes | `GET /api/salud` antes de abrir ninguna vista.                                                               | Responde 200 en menos de 5 s, aunque la función de Vercel esté en frío.        |
| Antes | Inicia sesión como admin y abre «Solo vencidos» en Alquileres, antes de escribir nada.                       | Hay un alquiler vencido para el paso 6; si no, falla sin crear datos.          |
| 1     | Como admin, crea en Personal un empleado sin correo.                                                         | El aviso de la cuenta creada.                                                  |
| 2     | El empleado inicia sesión con su teléfono y «Recordarme».                                                    | Llega al dashboard y la cookie `equitrak_sesion` dura más de un día.           |
| 3     | Da de alta dos equipos y un cliente.                                                                         | La ficha de cada uno.                                                          |
| 4     | Reserva una línea de hoy a hoy y otra de hoy a pasado mañana. Después intenta reservar el primer equipo hoy. | El alquiler «Reservado» y el error «El equipo ya está reservado o entregado…». |
| 5     | Entrega las dos líneas.                                                                                      | El alquiler «Entregado» y el equipo «Alquilado» con la obra como ubicación.    |
| 6     | Devuelve a tiempo la primera línea y, con daños, una línea vencida de `seed:demo`. Abre la orden.            | Cargo de L 0.00 y cargo por retraso; el equipo dañado queda en mantenimiento.  |
| 7     | Abre la factura del alquiler vencido y registra un pago de L 100.00 en efectivo.                             | El detalle de la factura y el aviso del pago con el saldo pendiente.           |
| 8     | Cierra la orden de mantenimiento con un coste de L 1,250.00.                                                 | «Orden cerrada: el equipo vuelve a estar disponible.»                          |
| 9     | Solo deja una anotación en el informe: este paso es manual (ver abajo).                                      |                                                                                |
| 10    | Como admin, abre el dashboard y las cuatro pestañas de Reportes.                                             | El título de cada vista.                                                       |

Los elementos se buscan por rol, etiqueta y nombre accesible, como en las pruebas
con React Testing Library. Cada ejecución añade un sufijo único (la hora en base 36) al nombre del empleado, los códigos, el documento y la obra, y elige un teléfono +504 0000-XXXX del 1000 al 9999, así que no repite datos.

### Lo que no se automatiza

- **Paso 9:** el workflow de recordatorios se lanza a mano, después de la
  prueba:

  ```bash
  gh workflow run recordatorios.yml
  gh run watch
  ```

  La llegada del mensaje se comprueba en el teléfono de `DEMO_TELEFONO`
  ([datos-demo.md](datos-demo.md)). Cada recordatorio se envía una sola vez
  ([notificaciones.md](notificaciones.md)): si el cron horario ya lo envió
  después de cargar la demo, la ejecución manual no envía nada.

- **Paso 6:** en producción no se puede adelantar el reloj, y la aplicación no
  reserva fechas pasadas. Por eso la devolución con retraso usa el primer
  alquiler de «Solo vencidos», que deja `seed:demo` (Inversiones y Obras
  Morazán). La prueba devuelve todas sus líneas, la primera con daños, para que
  se emita su factura. Si no queda ningún alquiler vencido, la prueba falla
  antes del paso 1, sin crear datos, y pide cargar la demo en una base nueva.

## Preparación

1. Instalar las dependencias y el navegador, una vez por equipo:

   ```bash
   npm install
   npx playwright install chromium
   ```

2. Copiar `e2e/.env.example` como `e2e/.env` y completar la URL y la cuenta
   admin. El archivo no se sube al repositorio.

   | Variable               | Valor                                                               |
   | ---------------------- | ------------------------------------------------------------------- |
   | `E2E_URL`              | URL de la aplicación sin barra final, como `http://localhost:5173`. |
   | `E2E_ADMIN_CORREO`     | Correo del admin que aprueba al empleado y revisa los reportes.     |
   | `E2E_ADMIN_CONTRASENA` | Su contraseña: la de `seed:admin` (`ADMIN_CONTRASENA`).             |

3. La base debe tener la demo recién cargada (`npm run seed:demo`) y el admin
   de `npm run seed:admin`.

## Ejecución

```bash
npm run test:e2e                                 # desde la raíz
npm run informe --workspace @equitrak/e2e        # abre el informe HTML
```

- **Ensayo:** contra local (`npm run dev:backend` y `npm run dev:frontend`, con
  una base propia) o contra un preview de Vercel. Un ensayo gasta el alquiler
  vencido de la demo; para repetirlo, cargue la demo en una base nueva.
- **Producción:** una sola vez, antes de la entrega del 13/12, con `E2E_URL` en
  la URL de producción.

`npm run test:e2e` no forma parte de `npm run check` ni de la CI, porque escribe
en la base de la URL. Playwright no reintenta la prueba: un segundo intento
repetiría altas y reservas a medias.

## Resultados

- **Capturas:** una o más por paso en `e2e/capturas/`, numeradas por paso
  (`06-devolucion-con-retraso-y-danos.png`).
- **Informe HTML:** `e2e/informe/`. Muestra cada paso con su duración, sus
  capturas y las anotaciones (la duración de la primera petición, los cargos
  previstos y el paso manual). Es la copia del guion para la presentación.
- **Trazas:** si la prueba falla, `e2e/resultados/` guarda la traza
  (`npx playwright show-trace …`) y la captura del fallo.

Las tres carpetas están en `.gitignore`, porque muestran datos de producción.
