// Se ejecuta en cada archivo de prueba del backend: cada prueba parte de una base vacía.
import { afterAll, beforeEach } from 'vitest'
import { cerrarBaseDePruebas, vaciarBaseDePruebas } from './base-de-pruebas.ts'

beforeEach(vaciarBaseDePruebas)
afterAll(cerrarBaseDePruebas)
