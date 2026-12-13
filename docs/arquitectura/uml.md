# Diagramas UML de Equitrak

Diagramas de casos de uso, clases, estados y secuencia del dominio de Equitrak.
Los términos siguen [CONTEXT.md](../../CONTEXT.md) y las decisiones están en
[docs/adr/](../adr/). Para la vista de arquitectura, ver [c4.md](c4.md).

## 1. Casos de uso

Mermaid no tiene diagrama de casos de uso, así que se representa con un
diagrama de flujo: los actores son círculos, los casos de uso son óvalos dentro
del límite del sistema y las relaciones `«include»` y `«extend»` son flechas
punteadas.

```mermaid
flowchart LR
  empleado(("Empleado"))
  admin(("Admin"))
  reloj(("Reloj<br/>GitHub Actions"))
  cliente(("Cliente"))

  admin -->|"generalización"| empleado

  subgraph equitrak["Equitrak"]
    direction TB
    registrarse(["Registrarse<br/>(admin pendiente)"])
    iniciarSesion(["Iniciar sesión"])
    gestionarEquipos(["Gestionar equipos"])
    gestionarClientes(["Gestionar clientes"])
    crearReserva(["Crear reserva"])
    cancelarReserva(["Cancelar reserva"])
    registrarEntrega(["Registrar entrega"])
    registrarDevolucion(["Registrar devolución"])
    calcularCargo(["Calcular cargo por retraso"])
    emitirFactura(["Emitir factura"])
    registrarPago(["Registrar pago"])
    actualizarUbicacion(["Actualizar ubicación declarada"])
    gestionarMantenimiento(["Gestionar órdenes<br/>de mantenimiento"])
    consultarEstado(["Consultar estado de equipos"])

    crearEmpleados(["Crear cuentas de empleado"])
    aprobarCuentas(["Aprobar cuentas pendientes"])
    restablecerContrasena(["Restablecer contraseña"])
    definirTarifas(["Definir categorías y tarifas"])
    darDeBaja(["Dar de baja un equipo"])
    anularFactura(["Anular factura"])
    fijarTasaIsv(["Fijar la tasa de ISV"])
    consultarReportes(["Consultar reportes"])

    enviarMensajes(["Enviar recordatorios<br/>y avisos de vencimiento"])
  end

  empleado --- iniciarSesion
  empleado --- gestionarEquipos
  empleado --- gestionarClientes
  empleado --- crearReserva
  empleado --- cancelarReserva
  empleado --- registrarEntrega
  empleado --- registrarDevolucion
  empleado --- registrarPago
  empleado --- actualizarUbicacion
  empleado --- gestionarMantenimiento
  empleado --- consultarEstado

  admin --- registrarse
  admin --- crearEmpleados
  admin --- aprobarCuentas
  admin --- restablecerContrasena
  admin --- definirTarifas
  admin --- darDeBaja
  admin --- anularFactura
  admin --- fijarTasaIsv
  admin --- consultarReportes

  reloj --- enviarMensajes
  enviarMensajes --- cliente

  registrarDevolucion -.->|"«include»"| calcularCargo
  emitirFactura -.->|"«extend»<br/>última línea devuelta"| registrarDevolucion
```

El admin hereda todos los casos de uso del empleado. «Emitir factura» extiende
«Registrar devolución» solo cuando se devuelve la última línea del alquiler.

## 2. Clases del dominio

```mermaid
classDiagram
  direction LR

  class Personal {
    nombreCompleto: Texto
    correo: Texto [0..1]
    telefono: Texto
    rol: Rol
    estadoCuenta: EstadoCuenta
    activo: Booleano
  }
  class Rol {
    <<enumeration>>
    admin
    empleado
  }
  class EstadoCuenta {
    <<enumeration>>
    pendiente
    aprobada
  }
  class Sesion {
    creadaEn: FechaHora
    expiraEn: FechaHora
    recordarme: Booleano
  }

  class Categoria {
    nombre: Texto
  }
  class Equipo {
    codigoInterno: Texto
    numeroSerie: Texto
    nombre: Texto
    tarifaDiaria: Lempiras
    estadoFisico: EstadoFisico
    ubicacionDeclarada: Texto
  }
  class EstadoFisico {
    <<enumeration>>
    disponible
    alquilado
    en_mantenimiento
    fuera_de_servicio
  }
  class CambioDeEstado {
    fecha: FechaHora
    estadoAnterior: EstadoFisico
    estadoNuevo: EstadoFisico
    ubicacion: Texto
    nota: Texto
  }

  class Cliente {
    nombre: Texto
    tipo: persona | empresa
    documento: Texto
    telefono: Texto
    direccion: Texto
    activo: Booleano
  }
  class Alquiler {
    obra: Texto
    creadoEn: FechaHora
    cancelado: Booleano
    estado() EstadoAlquiler
  }
  class EstadoAlquiler {
    <<enumeration>>
    reservado
    entregado
    devuelto
    cancelado
  }
  class LineaDeAlquiler {
    fechaInicio: Fecha
    fechaFin: Fecha
    tarifaDiaria: Lempiras
    estado: EstadoLinea
    fechaEntrega: Fecha
    fechaDevolucion: Fecha
    diasDeAtraso() Entero
    cargoPorRetraso() Lempiras
  }
  class EstadoLinea {
    <<enumeration>>
    reservada
    entregada
    devuelta
    cancelada
  }

  class Factura {
    numero: Texto
    fechaEmision: Fecha
    subtotal: Lempiras
    tasaIsv: Decimal
    isv: Lempiras
    total: Lempiras
    anulada: Booleano
    saldo() Lempiras
  }
  class Pago {
    fecha: Fecha
    monto: Lempiras
    metodo: efectivo | transferencia
  }

  class OrdenDeMantenimiento {
    tipo: preventiva | correctiva
    descripcion: Texto
    costo: Lempiras
    fechaApertura: Fecha
    fechaCierre: Fecha
  }
  class NotificacionEnviada {
    tipo: recordatorio | aviso_vencimiento
    enviadaEn: FechaHora
  }

  Personal "1" --> "*" Sesion : tiene
  Personal ..> Rol
  Personal ..> EstadoCuenta

  Categoria "1" --> "*" Equipo : agrupa
  Equipo ..> EstadoFisico
  Equipo "1" *-- "*" CambioDeEstado : historial
  Personal "1" --> "*" CambioDeEstado : registra

  Cliente "1" --> "*" Alquiler : solicita
  Personal "1" --> "*" Alquiler : registra
  Alquiler "1" *-- "1..*" LineaDeAlquiler : contiene
  Alquiler ..> EstadoAlquiler
  LineaDeAlquiler ..> EstadoLinea
  LineaDeAlquiler "*" --> "1" Equipo : usa

  Alquiler "1" --> "0..1" Factura : genera
  Factura "1" *-- "*" Pago : recibe

  Equipo "1" --> "*" OrdenDeMantenimiento : recibe
  Personal "1" --> "*" OrdenDeMantenimiento : registra

  LineaDeAlquiler "1" --> "*" NotificacionEnviada : origina

  note for Alquiler "estado() se deduce de sus líneas, salvo si fue cancelado"
  note for LineaDeAlquiler "Las fechas de las líneas activas de un mismo equipo no se solapan"
```

## 3. Estados del equipo

El estado físico se guarda; **reservado** se calcula a partir de las reservas
futuras ([ADR 0008](../adr/0008-estado-fisico-y-reservado-calculado.md)).

```mermaid
stateDiagram-v2
  [*] --> disponible : alta del equipo

  disponible --> reservado : se registra una reserva futura
  reservado --> disponible : se cancela la última reserva
  reservado --> alquilado : entrega
  disponible --> alquilado : entrega

  alquilado --> disponible : devolución en buen estado
  alquilado --> en_mantenimiento : devolución con daños

  disponible --> en_mantenimiento : se abre una orden
  en_mantenimiento --> disponible : se cierra la orden

  disponible --> fuera_de_servicio : baja (admin)
  alquilado --> fuera_de_servicio : baja (admin)
  en_mantenimiento --> fuera_de_servicio : baja (admin)
  fuera_de_servicio --> disponible : reactivación (admin)

  note right of reservado
    Calculado, no se guarda.
    Prioridad al mostrar el estado:
    fuera de servicio, en mantenimiento,
    alquilado, reservado, disponible.
  end note
```

Cada transición del estado físico queda en el historial de estado con fecha,
ubicación declarada y miembro del personal. En la entrega la ubicación pasa a
la obra del alquiler; en la devolución, a la bodega.

## 4. Estados de la línea de alquiler y del alquiler

Cada línea se entrega y se devuelve por separado.

```mermaid
stateDiagram-v2
  [*] --> reservada : se crea el alquiler
  reservada --> entregada : registrar entrega
  entregada --> devuelta : registrar devolución
  reservada --> cancelada : se cancela el alquiler
  devuelta --> [*]
  cancelada --> [*]

  note right of entregada
    Vencida si pasa la fecha de fin
    sin devolución. Es una condición,
    no un estado aparte.
  end note
```

El estado del alquiler se deduce de sus líneas:

```mermaid
stateDiagram-v2
  [*] --> reservado : se crea con una o más líneas
  reservado --> entregado : primera línea entregada
  reservado --> cancelado : cancelar (ninguna línea entregada)
  entregado --> devuelto : última línea devuelta / se emite la factura
  devuelto --> [*]
  cancelado --> [*]
```

## 5. Secuencia: reserva y entrega

```mermaid
sequenceDiagram
  autonumber
  actor E as Empleado
  participant S as SPA
  participant A as alquileres
  participant C as catálogo
  participant CL as clientes
  participant SG as seguimiento
  participant BD as PostgreSQL

  E->>S: Llena el formulario de reserva
  S->>A: POST /api/alquileres
  A->>CL: obtener cliente
  A->>C: obtener equipos y tarifas diarias
  A->>BD: Insertar alquiler y líneas (transacción)
  alt Fechas solapadas con otra línea del mismo equipo
    BD-->>A: Violación de la restricción de exclusión
    A-->>S: 409 EQUIPO_NO_DISPONIBLE
    S-->>E: Muestra el error junto a la línea
  else Fechas libres
    BD-->>A: Alquiler creado
    A-->>S: 201 alquiler reservado
    S-->>E: El equipo se muestra como «Reservado»
  end

  Note over E,BD: El día de inicio

  E->>S: Registra la entrega de una línea
  S->>A: POST /api/alquileres/:id/lineas/:linea/entrega
  A->>BD: Línea pasa a entregada (transacción)
  A->>SG: cambiar estado a alquilado, ubicación = obra
  SG->>BD: Actualizar equipo y añadir al historial
  A-->>S: 200 línea entregada
  S-->>E: Equipo «Alquilado» en la obra
```

## 6. Secuencia: devolución y factura

```mermaid
sequenceDiagram
  autonumber
  actor E as Empleado
  participant S as SPA
  participant A as alquileres
  participant SG as seguimiento
  participant F as facturación
  participant BD as PostgreSQL

  E->>S: Registra la devolución de una línea
  S->>A: POST /api/alquileres/:id/lineas/:linea/devolucion
  A->>A: Calcular días de atraso y cargo por retraso
  A->>BD: Línea pasa a devuelta (transacción)
  alt Vuelve con daños
    A->>SG: cambiar estado a en_mantenimiento, ubicación = bodega
  else Vuelve en buen estado
    A->>SG: cambiar estado a disponible, ubicación = bodega
  end
  SG->>BD: Actualizar equipo y añadir al historial
  opt Era la última línea entregada del alquiler
    A->>F: emitir factura con líneas y cargos por retraso
    F->>BD: Siguiente número EQ-NNNNNN, subtotal, ISV y total
    F-->>A: Factura emitida
  end
  A-->>S: 200 línea devuelta (y factura si se emitió)
  S-->>E: Muestra el resultado
```

## 7. Secuencia: recordatorio por WhatsApp

```mermaid
sequenceDiagram
  autonumber
  participant G as GitHub Actions
  participant N as notificaciones
  participant A as alquileres
  participant CL as clientes
  participant C as catálogo
  participant BD as PostgreSQL
  participant T as Twilio

  G->>N: POST /api/tareas/recordatorios (clave secreta)
  N->>N: Validar la clave
  N->>A: líneas que vencen mañana y líneas vencidas
  A-->>N: Líneas con su cliente, equipo y obra
  N->>CL: teléfonos de los clientes
  N->>C: nombres de los equipos
  loop Cada línea
    N->>BD: Registrar notificación (línea, tipo), sin duplicar
    alt Ya estaba registrada
      BD-->>N: Sin cambios
    else Registro nuevo
      N->>T: Enviar por WhatsApp mediante EnviadorMensajes<br/>(plantilla si está configurada; si no, texto)
      alt Twilio falla
        N->>BD: Eliminar el registro para reintentar en la próxima hora
      end
    end
  end
  N-->>G: 200 con los mensajes enviados y los fallidos
```
