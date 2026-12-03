## Qué cambia y por qué

<!--
Dos o tres oraciones: el problema o la necesidad, y cómo lo resuelve este PR.
Escríbalo para alguien que no ha visto el código: qué puede hacer ahora que
antes no podía, o qué se arregló.
-->

## Issue

<!-- Ejemplo: Closes JOS-32. Si no hay issue, explique por qué. -->

Closes JOS-

## Cambios principales

<!-- Los cambios que un revisor debe mirar primero, por módulo o por archivo. -->

-

## Cómo probarlo

<!--
Pasos para comprobar el cambio a mano: ruta, datos de prueba y resultado
esperado. Para cambios de UI, adjunte capturas o un GIF.
-->

1.

## Decisiones y riesgos

<!--
Alternativas descartadas, deuda técnica, migraciones o variables de entorno
nuevas. Enlace el ADR si la decisión es difícil de revertir. Borre la sección
si no aplica.
-->

## Comprobaciones

- [ ] `npm run check` pasa en local.
- [ ] Cada comportamiento nuevo tiene una prueba que falló antes del cambio.
- [ ] La documentación, los ADR o el diagrama C4 reflejan el cambio, o no hace
      falta actualizarlos.
- [ ] El PR no incluye secretos ni archivos `.env`.
