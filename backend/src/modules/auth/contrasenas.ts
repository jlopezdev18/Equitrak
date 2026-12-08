// Contraseñas cifradas con argon2id (ADR 0006), con el argon2 que trae Node desde
// la 24.7: no necesita un binario nativo que esbuild no puede empaquetar (ADR 0014).
// El hash se guarda en el formato PHC que usan las librerías de argon2:
// $argon2id$v=19$m=19456,t=2,p=1$<sal>$<hash>, ambos en base64 sin relleno.
import { argon2, randomBytes, randomInt, timingSafeEqual, type Argon2Parameters } from 'node:crypto'

// Parámetros mínimos que recomienda OWASP para argon2id: 19 MiB, 2 pasadas, 1 hilo.
const memoria = 19456
const pasadas = 2
const paralelismo = 1
const bytesSal = 16
const bytesHash = 32

const formatoPhc = new RegExp(
  `^\\$argon2id\\$v=19\\$m=${memoria},t=${pasadas},p=${paralelismo}\\$([A-Za-z0-9+/]+)\\$([A-Za-z0-9+/]+)$`,
)

function derivar(contrasena: string, sal: Buffer, longitud: number): Promise<Buffer> {
  const parametros: Argon2Parameters = {
    message: contrasena,
    nonce: sal,
    memory: memoria,
    passes: pasadas,
    parallelism: paralelismo,
    tagLength: longitud,
  }
  return new Promise((resolve, reject) => {
    argon2('argon2id', parametros, (error, hash) => (error ? reject(error) : resolve(hash)))
  })
}

function aBase64(datos: Buffer): string {
  return datos.toString('base64').replace(/=+$/, '')
}

/** Cifra la contraseña tal como se escribió, con una sal aleatoria nueva. */
export async function cifrarContrasena(contrasena: string): Promise<string> {
  const sal = randomBytes(bytesSal)
  const hash = await derivar(contrasena, sal, bytesHash)
  return `$argon2id$v=19$m=${memoria},t=${pasadas},p=${paralelismo}$${aBase64(sal)}$${aBase64(hash)}`
}

/** Comprueba la contraseña contra un hash de cifrarContrasena; un hash inválido no coincide. */
export async function verificarContrasena(
  contrasena: string,
  hashGuardado: string,
): Promise<boolean> {
  const partes = formatoPhc.exec(hashGuardado)
  if (!partes) return false

  const sal = Buffer.from(partes[1], 'base64')
  const esperado = Buffer.from(partes[2], 'base64')
  // Mínimos de argon2 para la sal y el hash: con menos, node:crypto lanza un error.
  if (sal.length < 8 || esperado.length < 4) return false

  const calculado = await derivar(contrasena, sal, esperado.length)
  return timingSafeEqual(calculado, esperado)
}

/** Letras y dígitos sin los que se confunden al dictarlos o copiarlos: 0, O, 1, I y l. */
const alfabetoTemporal = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'

/** 12 caracteres de 57 posibles: unos 70 bits de entropía. */
const longitudTemporal = 12

/**
 * Contraseña temporal que un admin genera para un empleado (ADR 0006). Usa el
 * generador seguro de node:crypto, sin sesgo de módulo. No se registra en logs:
 * solo viaja en la respuesta al admin y se guarda su hash.
 */
export function generarContrasenaTemporal(): string {
  let contrasena = ''
  for (let i = 0; i < longitudTemporal; i += 1) {
    contrasena += alfabetoTemporal[randomInt(alfabetoTemporal.length)]
  }
  return contrasena
}
