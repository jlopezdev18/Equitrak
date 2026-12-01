export interface EstadoSalud {
  estado: 'ok'
}

export function obtenerSalud(): EstadoSalud {
  return { estado: 'ok' }
}
