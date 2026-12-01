# Sesiones en el servidor y cuentas aprobadas por un admin

**Estado:** aceptada · **Fecha:** 2026-11-19

Solo el personal de la empresa usa Equitrak; los clientes no inician sesión.

## Decisión

- **Registro:** el formulario de `equitrak-register.html` crea una **cuenta
  pendiente** de rol empleado, que no puede iniciar sesión hasta que un admin la
  apruebe.
- **Sesión:** se guarda en una tabla de PostgreSQL y el navegador recibe solo un
  identificador en una cookie `httpOnly`, `Secure` y `SameSite=Lax`.
  «Recordarme» marcado mantiene la sesión 30 días; desmarcado, la cookie dura
  hasta cerrar el navegador.
- **Contraseñas:** cifradas con argon2id.
- **Primer admin:** lo crea el script `npm run seed:admin` con datos de variables
  de entorno.
- **«¿Olvidó su contraseña?»:** un admin genera una contraseña temporal y el
  empleado debe cambiarla al iniciar sesión.

## Opciones consideradas

- **JWT sin estado:** al desactivar a un empleado o cambiar su rol habría que
  esperar a que el token caduque. Con sesiones basta con borrarlas.
- **Recuperación por SMS o email:** exigiría otro proveedor o enviar mensajes a
  números no verificados en Twilio. Queda como mejora futura.
- **Registro abierto sin aprobación:** cualquiera podría entrar en un sistema
  interno.
