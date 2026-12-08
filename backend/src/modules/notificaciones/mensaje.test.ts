import { describe, expect, it } from 'vitest'
import { PLANTILLAS, textoDelMensaje, variablesDelMensaje, type Mensaje } from './mensaje.ts'

const recordatorio: Mensaje = {
  tipo: 'recordatorio',
  equipo: 'Retroexcavadora CAT 420F',
  obra: 'Residencial Las Lomas',
  fechaFin: '2026-03-12',
}

describe('variablesDelMensaje', () => {
  it('numera el equipo, la obra y la fecha de fin como las variables de la plantilla', () => {
    expect(variablesDelMensaje(recordatorio)).toEqual({
      1: 'Retroexcavadora CAT 420F',
      2: 'Residencial Las Lomas',
      3: '12/03/2026',
    })
  })
})

describe('textoDelMensaje', () => {
  it('escribe el recordatorio con los datos de la línea', () => {
    expect(textoDelMensaje(recordatorio)).toBe(
      'Equitrak: el alquiler de Retroexcavadora CAT 420F en la obra Residencial Las Lomas ' +
        'termina mañana, 12/03/2026. Por favor, prepare el equipo para su devolución.',
    )
  })

  it('escribe el aviso de vencimiento con los datos de la línea', () => {
    expect(textoDelMensaje({ ...recordatorio, tipo: 'aviso_vencimiento' })).toBe(
      'Equitrak: el alquiler de Retroexcavadora CAT 420F en la obra Residencial Las Lomas ' +
        'terminó el 12/03/2026 y el equipo aún no se ha devuelto. Por favor, comuníquese ' +
        'con nosotros para coordinar la devolución.',
    )
  })
})

describe('PLANTILLAS', () => {
  // Meta rechaza las plantillas que empiezan o terminan con una variable.
  it.each(Object.entries(PLANTILLAS))(
    'la plantilla %s usa las tres variables y empieza y termina con texto fijo',
    (_tipo, plantilla) => {
      expect(plantilla.match(/\{\{\d+\}\}/g)).toEqual(['{{1}}', '{{2}}', '{{3}}'])
      expect(plantilla).not.toMatch(/^\{\{|\}\}$/)
    },
  )
})
