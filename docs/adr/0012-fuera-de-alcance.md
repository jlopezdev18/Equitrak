# Fuera de alcance

**Estado:** aceptada · **Fecha:** 2026-11-19

Estas funciones se descartaron a propósito. Si se proponen más adelante,
requieren un ADR nuevo.

| Fuera de alcance                                | Motivo                                                  | Cómo se añadiría                                    |
| ----------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------- |
| Portal de clientes                              | Solo el personal usa el sistema                         | Un rol nuevo y sus rutas                            |
| Varias empresas (multiempresa)                  | Es una sola empresa de alquiler                         | Afectaría a todas las tablas y consultas            |
| GPS o IoT en tiempo real                        | Requiere hardware; basta con la ubicación declarada     | Un módulo de telemetría aparte                      |
| Pasarela de pago                                | Los clientes no usan el sistema; los pagos se registran | Un _adapter_ en facturación                         |
| Factura fiscal del SAR (CAI y rango autorizado) | Las facturas son comprobantes internos                  | Formato de número y datos del CAI en facturación    |
| Mantenimiento preventivo programado             | Solo se registran órdenes                               | Programación por fecha u horómetro                  |
| Email                                           | Las notificaciones son por SMS                          | Otra implementación del _adapter_ de notificaciones |

## Decisiones menores relacionadas

- **ISV:** las facturas muestran subtotal, ISV y total. La tasa es configurable
  (15 % por defecto) y cada factura guarda la tasa con que se emitió.
- **Borrado lógico:** nada con historial se borra. Los equipos pasan a fuera de
  servicio y los clientes y miembros del personal se marcan como inactivos.
- **Reportes:** se calculan con SQL al consultarlos, sin tablas de resumen.
