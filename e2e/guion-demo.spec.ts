import { join } from 'node:path'
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test'

/**
 * Guion de la demo (JOS-66): los 10 pasos de la presentación, en orden, contra la
 * URL de E2E_URL. Escribe datos reales; cada ejecución usa un sufijo único en los
 * nombres para no chocar con la anterior. El paso 6 devuelve con retraso un
 * alquiler vencido que deja `seed:demo`, porque la app no reserva fechas pasadas.
 */

/** Tiempo máximo de la primera petición a la API, con la función en frío. */
const LIMITE_PRIMERA_PETICION_MS = 5_000

const sufijo = Date.now().toString(36).toUpperCase()

const empleado = {
  nombre: `Empleado Prueba ${sufijo}`,
  correo: `e2e.${sufijo.toLowerCase()}@example.com`,
  // Los teléfonos +504 0000-XXXX no existen en Honduras (docs/datos-demo.md).
  telefono: `+504 0000-${String(Date.now() % 10_000).padStart(4, '0')}`,
  contrasena: `e2e-${sufijo.toLowerCase()}-clave`,
}

const equipoA = {
  codigo: `E2E-${sufijo}-A`,
  serie: `SER-${sufijo}-A`,
  nombre: `Rodo compactador ${sufijo}`,
  tarifa: '1500.00',
}

const equipoB = {
  codigo: `E2E-${sufijo}-B`,
  serie: `SER-${sufijo}-B`,
  nombre: `Bomba sumergible ${sufijo}`,
  tarifa: '900.00',
}

const cliente = {
  nombre: `Constructora Prueba ${sufijo}`,
  documento: `E2E-${sufijo}`,
  telefono: '+504 0000-0066',
  direccion: 'Colonia Prueba, bloque E, Tegucigalpa',
}

const obra = `Obra de prueba ${sufijo}`

/** Lo que el guion se pasa de un paso a otro. */
const estado = {
  equipoAId: 0,
  alquilerId: 0,
  alquilerVencidoId: 0,
  equipoConDanos: '',
  ordenId: 0,
}

function variable(nombre: string): string {
  const valor = process.env[nombre]
  if (!valor) throw new Error(`Falta ${nombre}: cópielo de e2e/.env.example a e2e/.env.`)
  return valor
}

/** Día de hoy en Tegucigalpa más `dias`, como AAAA-MM-DD: las fechas de la app (ADR 0011). */
function diaEnTegucigalpa(dias = 0): string {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Tegucigalpa' }).format(
    new Date(),
  )
  const dia = new Date(`${hoy}T12:00:00Z`)
  dia.setUTCDate(dia.getUTCDate() + dias)
  return dia.toISOString().slice(0, 10)
}

function etiquetaDe({ codigo, nombre }: { codigo: string; nombre: string }): string {
  return `${codigo} · ${nombre}`
}

/** Guarda una captura de toda la página en e2e/capturas/ y la adjunta al informe. */
async function capturar(page: Page, nombre: string): Promise<void> {
  const path = join(import.meta.dirname, 'capturas', `${nombre}.png`)
  // Desde arriba: con la vista desplazada, la cabecera fija saldría a media captura.
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path, fullPage: true })
  await test.info().attach(nombre, { path, contentType: 'image/png' })
}

/** El valor de una ficha `<dl>`: el `<dd>` que sigue al `<dt>` con ese término. */
function valorDe(page: Page, termino: string): Locator {
  return page
    .getByRole('term')
    .filter({ hasText: new RegExp(`^${termino}$`) })
    .locator('xpath=following-sibling::dd[1]')
}

function idEnLaUrl(page: Page): number {
  const id = Number(new URL(page.url()).pathname.split('/').at(-1))
  expect(id, `La URL ${page.url()} no termina en un id.`).toBeGreaterThan(0)
  return id
}

/** Elige en un `<select>` la opción cuyo texto contiene `texto`, como un código interno. */
async function elegirOpcion(select: Locator, texto: string): Promise<void> {
  const valor = await select.locator('option', { hasText: texto }).getAttribute('value')
  expect(valor, `No hay ninguna opción con «${texto}».`).toBeTruthy()
  await select.selectOption(valor ?? '')
}

/**
 * El enlace al primer alquiler de «Solo vencidos»: líneas entregadas cuya fecha de
 * fin ya pasó. Con fechas solo de hoy en adelante, solo `seed:demo` deja alguno.
 */
async function primerAlquilerVencido(page: Page): Promise<Locator> {
  await page.goto('/alquileres?vencidos=true')
  return page.getByRole('region', { name: 'Lista de alquileres' }).getByRole('link').first()
}

async function nuevaPagina(browser: Browser): Promise<Page> {
  const contexto = await browser.newContext({
    baseURL: variable('E2E_URL'),
    locale: 'es-HN',
    timezoneId: 'America/Tegucigalpa',
  })
  return contexto.newPage()
}

async function iniciarSesion(
  page: Page,
  correoOTelefono: string,
  contrasena: string,
  recordarme = false,
): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('Correo o teléfono').fill(correoOTelefono)
  await page.getByLabel('Contraseña', { exact: true }).fill(contrasena)
  if (recordarme) await page.getByRole('checkbox', { name: 'Recordarme' }).check()
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
}

async function registrarEquipo(page: Page, equipo: typeof equipoA): Promise<number> {
  await page.goto('/equipos/nuevo')
  await page.getByLabel('Categoría').selectOption({ index: 1 })
  await page.getByLabel('Código interno').fill(equipo.codigo)
  await page.getByLabel('Número de serie').fill(equipo.serie)
  await page.getByLabel('Nombre').fill(equipo.nombre)
  await page.getByLabel('Tarifa diaria (L)').fill(equipo.tarifa)
  await page.getByRole('button', { name: 'Registrar equipo' }).click()
  await expect(page.getByRole('heading', { level: 1, name: equipo.nombre })).toBeVisible()
  return idEnLaUrl(page)
}

async function llenarLinea(
  linea: Locator,
  equipo: typeof equipoA,
  inicio: string,
  fin: string,
): Promise<void> {
  await elegirOpcion(linea.getByLabel('Equipo'), equipo.codigo)
  await linea.getByLabel('Fecha de inicio').fill(inicio)
  await linea.getByLabel('Fecha de fin').fill(fin)
}

async function empezarReserva(page: Page): Promise<void> {
  await page.goto('/alquileres/nuevo')
  await page
    .getByLabel('Cliente')
    .selectOption({ label: `${cliente.nombre} (${cliente.documento})` })
  await page.getByLabel('Obra').fill(obra)
}

async function entregar(page: Page, etiqueta: string): Promise<void> {
  await page.getByRole('button', { name: `Registrar entrega de ${etiqueta}` }).click()
  await page
    .getByRole('group', { name: `Confirmar la entrega de ${etiqueta}` })
    .getByRole('button', { name: 'Confirmar entrega' })
    .click()
  await expect(
    page.getByRole('status').filter({ hasText: `Entrega registrada: ${etiqueta}` }),
  ).toBeVisible()
}

/** Abre la devolución de una línea, elige la condición y la confirma. */
async function devolver(
  page: Page,
  etiqueta: string,
  condicion: 'En buen estado' | 'Con daños',
  nota = '',
): Promise<Locator> {
  await page.getByRole('button', { name: `Registrar devolución de ${etiqueta}` }).click()
  const formulario = page.getByRole('form', { name: `Devolución de ${etiqueta}` })
  await formulario.getByRole('radio', { name: condicion }).check()
  if (nota) await formulario.getByLabel('Nota (opcional)').fill(nota)
  // El cargo previsto se comprueba antes de confirmar, mientras el formulario sigue abierto.
  const cargoPrevisto = (await formulario.getByRole('definition').allTextContents()).join(' · ')
  await formulario.getByRole('button', { name: 'Confirmar devolución' }).click()
  const aviso = page.getByRole('status').filter({ hasText: `Devolución registrada: ${etiqueta}` })
  await expect(aviso).toBeVisible()
  await expect(
    page.getByRole('button', { name: `Registrar devolución de ${etiqueta}` }),
  ).toHaveCount(0)
  test
    .info()
    .annotations.push({ type: 'cargo previsto', description: `${etiqueta}: ${cargoPrevisto}` })
  return aviso
}

test('guion de la demo de punta a punta', async ({ page, browser, request }) => {
  variable('E2E_URL')
  const admin = await nuevaPagina(browser)

  await test.step('Antes: la primera petición a la API responde en pocos segundos', async () => {
    const inicio = performance.now()
    const respuesta = await request.get('/api/salud', { timeout: 30_000 })
    const duracion = Math.round(performance.now() - inicio)
    test.info().annotations.push({ type: 'primera petición', description: `${duracion} ms` })
    expect(respuesta.ok(), `GET /api/salud respondió ${respuesta.status()}.`).toBe(true)
    expect(duracion, 'La primera petición a la API tardó demasiado.').toBeLessThan(
      LIMITE_PRIMERA_PETICION_MS,
    )
  })

  await test.step('Antes: la demo tiene un alquiler vencido para el paso 6', async () => {
    // Se comprueba antes de escribir nada, para no dejar los pasos 1 a 5 a medias.
    await iniciarSesion(admin, variable('E2E_ADMIN_CORREO'), variable('E2E_ADMIN_CONTRASENA'))
    await expect(
      await primerAlquilerVencido(admin),
      'No hay alquileres vencidos: cargue seed:demo en una base nueva antes del guion.',
    ).toBeVisible()
  })

  await test.step('1. Registrar un empleado; el admin aprueba la cuenta', async () => {
    await page.goto('/registro')
    await page.getByLabel('Nombre y apellido').fill(empleado.nombre)
    await page.getByLabel('Correo electrónico').fill(empleado.correo)
    await page.getByLabel('Teléfono de contacto').fill(empleado.telefono)
    await page.getByLabel('Contraseña', { exact: true }).fill(empleado.contrasena)
    await page.getByLabel('Confirmar contraseña', { exact: true }).fill(empleado.contrasena)
    await page.getByRole('checkbox', { name: /Acepto los Términos del servicio/ }).check()
    await page.getByRole('button', { name: 'Crear cuenta' }).click()
    await expect(page.getByText('Su cuenta quedó pendiente de aprobación.')).toBeVisible()
    await capturar(page, '01-registro-pendiente')

    await admin.goto('/personal?estado=pendiente')
    await admin.getByRole('button', { name: `Aprobar a ${empleado.nombre}` }).click()
    await expect(
      admin.getByRole('status').filter({ hasText: `Se aprobó la cuenta de ${empleado.nombre}.` }),
    ).toBeVisible()
    await expect(admin.getByRole('button', { name: `Aprobar a ${empleado.nombre}` })).toHaveCount(0)
    await capturar(admin, '01-cuenta-aprobada')
  })

  await test.step('2. El empleado inicia sesión con «Recordarme»', async () => {
    await iniciarSesion(page, empleado.correo, empleado.contrasena, true)
    // Con «Recordarme» la cookie de sesión sobrevive al cierre del navegador (ADR 0006).
    const cookies = await page.context().cookies()
    const sesion = cookies.find(({ name }) => name === 'equitrak_sesion')
    expect(sesion?.expires, 'La cookie de sesión no es persistente.').toBeGreaterThan(
      Date.now() / 1000 + 24 * 60 * 60,
    )
    await capturar(page, '02-dashboard-empleado')
  })

  await test.step('3. Dar de alta un equipo y un cliente', async () => {
    // Dos equipos propios: las dos líneas del paso 4 empiezan hoy y se entregan hoy.
    estado.equipoAId = await registrarEquipo(page, equipoA)
    await capturar(page, '03-equipo-registrado')
    await registrarEquipo(page, equipoB)

    await page.goto('/clientes/nuevo')
    await page.getByLabel('Nombre').fill(cliente.nombre)
    await page.getByRole('radio', { name: 'Empresa' }).check()
    await page.getByLabel('Documento (DNI o RTN)').fill(cliente.documento)
    await page.getByLabel('Teléfono').fill(cliente.telefono)
    await page.getByLabel('Dirección').fill(cliente.direccion)
    await page.getByRole('button', { name: 'Registrar cliente' }).click()
    await expect(page.getByRole('heading', { level: 1, name: cliente.nombre })).toBeVisible()
    await capturar(page, '03-cliente-registrado')
  })

  await test.step('4. Reservar dos líneas de fechas distintas; una reserva solapada da error', async () => {
    await empezarReserva(page)
    await llenarLinea(
      page.getByRole('group', { name: 'Línea 1' }),
      equipoA,
      diaEnTegucigalpa(),
      diaEnTegucigalpa(),
    )
    await page.getByRole('button', { name: 'Añadir equipo' }).click()
    await llenarLinea(
      page.getByRole('group', { name: 'Línea 2' }),
      equipoB,
      diaEnTegucigalpa(),
      diaEnTegucigalpa(2),
    )
    await page.getByRole('button', { name: 'Reservar' }).click()
    await expect(page.getByRole('heading', { level: 1, name: /^Alquiler n\.º \d+$/ })).toBeVisible()
    estado.alquilerId = idEnLaUrl(page)
    await expect(valorDe(page, 'Estado')).toContainText('Reservado')
    await capturar(page, '04-reserva-creada')

    await empezarReserva(page)
    await llenarLinea(
      page.getByRole('group', { name: 'Línea 1' }),
      equipoA,
      diaEnTegucigalpa(),
      diaEnTegucigalpa(1),
    )
    await page.getByRole('button', { name: 'Reservar' }).click()
    await expect(
      page.getByText('El equipo ya está reservado o entregado en esas fechas.'),
    ).toBeVisible()
    await expect(page).toHaveURL(/\/alquileres\/nuevo$/)
    await capturar(page, '04-reserva-solapada')
  })

  await test.step('5. Entregar las dos líneas; el equipo queda alquilado en la obra', async () => {
    await page.goto(`/alquileres/${estado.alquilerId}`)
    await entregar(page, etiquetaDe(equipoA))
    await entregar(page, etiquetaDe(equipoB))
    await expect(valorDe(page, 'Estado')).toContainText('Entregado')
    await capturar(page, '05-lineas-entregadas')

    await page.goto(`/equipos/${estado.equipoAId}`)
    await expect(valorDe(page, 'Estado')).toHaveText('Alquilado')
    await expect(valorDe(page, 'Ubicación declarada')).toHaveText(obra)
    await capturar(page, '05-equipo-en-la-obra')
  })

  await test.step('6. Devolver una línea a tiempo y otra con retraso y daños', async () => {
    await page.goto(`/alquileres/${estado.alquilerId}`)
    const aTiempo = await devolver(page, etiquetaDe(equipoA), 'En buen estado')
    await expect(aTiempo).toContainText('quedó disponible en la bodega. Cargo por retraso: L 0.00.')
    await capturar(page, '06-devolucion-a-tiempo')

    // El alquiler vencido de seed:demo, comprobado en el paso 0.
    await (await primerAlquilerVencido(page)).click()
    await expect(page.getByRole('heading', { level: 1, name: /^Alquiler n\.º \d+$/ })).toBeVisible()
    estado.alquilerVencidoId = idEnLaUrl(page)

    const pendientes = page.getByRole('button', { name: /^Registrar devolución de / })
    const etiquetaConDanos = (await pendientes.first().textContent())
      ?.replace('Registrar devolución de', '')
      .trim()
    expect(etiquetaConDanos, 'El alquiler vencido no tiene líneas en la obra.').toBeTruthy()
    estado.equipoConDanos = etiquetaConDanos ?? ''
    const conRetraso = await devolver(
      page,
      estado.equipoConDanos,
      'Con daños',
      'Golpe en el chasis detectado en la prueba de aceptación.',
    )
    await expect(conRetraso).toContainText('quedó en mantenimiento en la bodega.')
    await expect(conRetraso).not.toContainText('Cargo por retraso: L 0.00.')
    await capturar(page, '06-devolucion-con-retraso-y-danos')

    // Se devuelven las demás líneas para que se emita la factura del paso 7.
    while ((await pendientes.count()) > 0) {
      const etiqueta = (await pendientes.first().textContent())
        ?.replace('Registrar devolución de', '')
        .trim()
      await devolver(page, etiqueta ?? '', 'En buen estado')
    }
    await expect(page.getByRole('status').filter({ hasText: 'Se emitió la factura' })).toBeVisible()

    // La devolución con daños deja el equipo en mantenimiento, sin orden: se abre aquí.
    const codigoConDanos = estado.equipoConDanos.split(' · ')[0] ?? ''
    await page.goto('/mantenimiento/nueva')
    await elegirOpcion(page.getByLabel('Equipo'), `${codigoConDanos} ·`)
    await expect(page.getByLabel('Equipo')).toContainText('(en mantenimiento)')
    await page.getByLabel('Tipo').selectOption({ label: 'Correctiva' })
    await page.getByLabel('Descripción').fill('Reparar el golpe en el chasis de la devolución.')
    await page.getByRole('button', { name: 'Abrir orden' }).click()
    await expect(page).toHaveURL(/\/mantenimiento\/\d+$/)
    estado.ordenId = idEnLaUrl(page)
    await capturar(page, '06-orden-de-mantenimiento')
  })

  await test.step('7. Ver la factura emitida y registrar un pago parcial', async () => {
    await page.goto(`/alquileres/${estado.alquilerVencidoId}`)
    await valorDe(page, 'Factura').getByRole('link').click()
    await expect(page).toHaveURL(/\/facturas\/\d+$/)
    await expect(page.getByRole('region', { name: 'Detalle de la factura' })).toContainText(
      estado.equipoConDanos.split(' · ')[0] ?? '',
    )
    await capturar(page, '07-factura-emitida')

    const pago = page.getByRole('form', { name: 'Registrar un pago' })
    await pago.getByLabel('Monto (L)').fill('100.00')
    await pago.getByRole('radio', { name: 'Efectivo' }).check()
    await pago.getByRole('button', { name: 'Registrar pago' }).click()
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: /Pago registrado: L 100\.00 .*Saldo pendiente: L/ }),
    ).toBeVisible()
    await capturar(page, '07-pago-parcial')
  })

  await test.step('8. Cerrar la orden de mantenimiento', async () => {
    await page.goto(`/mantenimiento/${estado.ordenId}`)
    await page.getByLabel('Coste final (L)').fill('1250.00')
    await page.getByRole('button', { name: 'Cerrar orden' }).click()
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: 'Orden cerrada: el equipo vuelve a estar disponible.' }),
    ).toBeVisible()
    await capturar(page, '08-orden-cerrada')
  })

  await test.step('9. Recordatorios: se lanzan y se comprueban a mano', async () => {
    test.info().annotations.push({
      type: 'paso manual',
      description:
        'Ejecutar `gh workflow run recordatorios.yml` y comprobar que llega el mensaje al teléfono de DEMO_TELEFONO.',
    })
  })

  await test.step('10. Revisar el dashboard y los reportes como admin', async () => {
    await admin.goto('/dashboard')
    await expect(admin.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
    await expect(admin.getByRole('heading', { name: 'Equipos por estado' })).toBeVisible()
    await capturar(admin, '10-dashboard')

    await admin
      .getByRole('navigation', { name: 'Principal' })
      .getByRole('link', { name: 'Reportes' })
      .click()
    const reportes = [
      {
        pestana: 'Utilización',
        titulo: 'Reporte de utilización',
        captura: '10-reporte-utilizacion',
      },
      { pestana: 'Ingresos', titulo: 'Reporte de ingresos', captura: '10-reporte-ingresos' },
      {
        pestana: 'Alquileres vencidos',
        titulo: 'Alquileres vencidos',
        captura: '10-reporte-vencidos',
      },
      {
        pestana: 'Equipos en mantenimiento',
        titulo: 'Reporte de mantenimiento',
        captura: '10-reporte-mantenimiento',
      },
    ]
    for (const { pestana, titulo, captura } of reportes) {
      await admin
        .getByRole('navigation', { name: 'Tipos de reporte' })
        .getByRole('link', { name: pestana })
        .click()
      await expect(admin.getByRole('heading', { level: 1, name: titulo })).toBeVisible()
      await capturar(admin, captura)
    }
  })
})
