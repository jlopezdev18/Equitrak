# ADR 0018: Ingreso con correo o teléfono y empleados creados por un admin

**Estado:** aceptada · **Fecha:** 2026-12-13

Sustituye el punto **Registro** del [ADR 0006](0006-sesiones-en-servidor.md).

## Contexto

El [ADR 0006](0006-sesiones-en-servidor.md) decidió que el registro de
`equitrak-register.html` crea una cuenta pendiente de empleado, con correo
obligatorio, y que se inicia sesión con ese correo. No todos los empleados de la
empresa tienen correo, así que no pueden registrarse ni iniciar sesión (JOS-73).

Todos tienen teléfono, que ya es obligatorio en la tabla `personal`, pero se
escribe de muchas formas: «9999-0000», «99990000» o «+504 9999 0000».

## Decisión

- **Inicio de sesión:** el campo de la plantilla pasa a ser «Correo o teléfono».
  Lo que lleva @ se busca por correo; lo demás, por teléfono. Vale para admins y
  empleados. El error de credenciales no dice si el correo o el teléfono existen.
- **Teléfono único:** el teléfono es único en el personal según sus dígitos, sin
  el código de país de Honduras (504). La función SQL `IMMUTABLE`
  `telefono_digitos` hace esa normalización. La usan el índice único
  `personal_telefono_unique` y la búsqueda del inicio de sesión, así que la regla
  vive en un solo sitio.
- **Correo:** opcional para los empleados y obligatorio para los admins
  (`CHECK personal_admin_con_correo`).
- **Empleados:** solo los crea un admin desde «Personal», con nombre, teléfono,
  correo opcional y contraseña (`POST /api/personal`). La cuenta queda aprobada
  y activa, y la contraseña es definitiva.
- **Registro:** el formulario de `equitrak-register.html` crea una **cuenta
  pendiente de admin**, que otro admin aprueba. El primer admin sigue saliendo de
  `npm run seed:admin`.
- **Rol:** ya no se cambia. Admins y empleados son cuentas distintas:
  `PATCH /api/personal/:id` solo acepta `activo`.

### Opciones consideradas

- **Usuario y contraseña para los empleados:** exigía una columna `usuario`
  nueva y que cada empleado recordara un nombre más. El teléfono ya existe y lo
  conocen.
- **Registro abierto a empleados con correo opcional:** cambiaba menos, pero
  cualquiera podría pedir una cuenta de empleado sin correo con un teléfono
  ajeno. Que el admin la cree evita ese paso de aprobación.
- **Pestañas Admin y Empleado en el login:** se alejaba de la plantilla
  obligatoria. Un solo campo conserva su diseño.
- **Normalizar el teléfono en TypeScript:** habría una segunda copia de la regla.
  `drizzle-kit` parte en las comas la expresión de un índice, así que la
  normalización va en una función SQL creada a mano en la migración 0010.

## Consecuencias

**Positivas**

- Un empleado sin correo entra con su teléfono, escrito como quiera.
- Dos cuentas no pueden compartir teléfono, aunque se escriba distinto.
- Sin cambio de rol, cada cuenta conserva el dato con que se creó: los admins,
  su correo.

**Negativas**

- La migración 0010 falla si dos miembros ya comparten teléfono: hay que
  revisarlo en Neon antes de desplegarla.
- Solo se ignora el 504 de Honduras: un número de otro país con los mismos 8
  dígitos finales cuenta como distinto.
- Para que un empleado pase a admin hay que crearle una cuenta de admin nueva.
- `drizzle-kit` no gestiona la función `telefono_digitos`: un cambio en ella va
  en una migración escrita a mano.
