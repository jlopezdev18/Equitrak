# ADR 0006: Sesiones en el servidor y cuentas aprobadas por un admin

**Estado:** aceptada · **Fecha:** 2026-11-19 · El [ADR 0018](0018-ingreso-con-correo-o-telefono.md)
sustituye el punto **Registro**

## Contexto

Solo el personal de la empresa usa Equitrak; los clientes no inician sesión. Un
admin debe poder desactivar a un empleado o cambiarle el rol con efecto
inmediato. Las plantillas `equitrak-login.html` y `equitrak-register.html`
incluyen registro, «Recordarme» y «¿Olvidó su contraseña?», y el sistema no
tiene un canal verificado (email o SMS) para recuperar contraseñas.

## Decisión

- **Registro:** el formulario de `equitrak-register.html` crea una **cuenta
  pendiente** de rol empleado, que no puede iniciar sesión hasta que un admin la
  apruebe.
- **Sesión:** se guarda en una tabla de PostgreSQL y el navegador recibe solo un
  identificador en una cookie `httpOnly`, `Secure` y `SameSite=Lax`. Solo en
  local y en las pruebas la cookie no es `Secure`, para funcionar en
  `http://localhost`.
  «Recordarme» marcado mantiene la sesión 30 días; desmarcado, la cookie dura
  hasta cerrar el navegador.
- **Contraseñas:** cifradas con argon2id.
- **Primer admin:** lo crea el script `npm run seed:admin` con datos de variables
  de entorno.
- **«¿Olvidó su contraseña?»:** un admin genera una contraseña temporal y el
  empleado debe cambiarla al iniciar sesión.

### Opciones consideradas

- **JWT sin estado:** al desactivar a un empleado o cambiar su rol habría que
  esperar a que el token caduque. Con sesiones basta con borrarlas.
- **Recuperación por SMS o email:** exigiría otro proveedor o enviar mensajes a
  números no verificados en Twilio. Queda como mejora futura.
- **Registro abierto sin aprobación:** cualquiera podría entrar en un sistema
  interno.

## Consecuencias

**Positivas**

- Desactivar a un empleado o cambiar su rol tiene efecto en la siguiente
  petición, porque basta con borrar sus sesiones.
- El token nunca es accesible desde JavaScript, lo que reduce el impacto de un
  XSS.

**Negativas**

- Cada petición autenticada consulta la tabla de sesiones.
- La cookie exige que la SPA y la API compartan origen
  ([ADR 0014](0014-despliegue-en-vercel.md)).
- Recuperar la contraseña depende de que un admin esté disponible.
