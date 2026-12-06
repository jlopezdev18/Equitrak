export {
  loginSchema,
  registroSchema,
  type DatosLogin,
  type DatosRegistro,
} from './autenticacion.ts'
export { errorApiSchema, type ErrorApi } from './errores.ts'
export { categoriaSchema, type Categoria, type DatosCategoria } from './catalogo.ts'
export {
  clienteSchema,
  estadoClienteSchema,
  normalizarTelefono,
  tiposCliente,
  type DatosCliente,
  type EstadoCliente,
  type TipoCliente,
  type ValoresCliente,
} from './clientes.ts'
