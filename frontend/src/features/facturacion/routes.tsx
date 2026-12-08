import type { RouteObject } from 'react-router'
import { fijarTasaIsvAction } from './actions.ts'
import { anularFacturaAction } from './anulacion.ts'
import FacturaDetallePage from './FacturaDetallePage.tsx'
import FacturacionErrorBoundary from './FacturacionErrorBoundary.tsx'
import FacturasPage from './FacturasPage.tsx'
import { facturaLoader, facturasLoader, tasaIsvLoader } from './loaders.ts'
import { registrarPagoAction } from './pago.ts'
import TasaIsvPage from './TasaIsvPage.tsx'
import './facturacion.css'

/** Vistas de facturas (ADR 0007): la lista y el detalle imprimible. Las facturas no se crean aquí. */
export const facturacionRoutes: RouteObject = {
  path: 'facturas',
  ErrorBoundary: FacturacionErrorBoundary,
  children: [
    { index: true, loader: facturasLoader, Component: FacturasPage },
    { path: ':id', loader: facturaLoader, Component: FacturaDetallePage },
    // Solo recibe el envío de la anulación desde el detalle.
    { path: ':id/anulacion', action: anularFacturaAction },
    // Solo recibe el envío de «Registrar pago» desde el detalle.
    { path: ':id/pagos', action: registrarPagoAction },
  ],
}

/**
 * Tasa de ISV, hija de RequireAdmin: un empleado ve el aviso de acceso denegado.
 * Su ruta estática gana a `facturas/:id`.
 */
export const tasaIsvRoute: RouteObject = {
  path: 'facturas/tasa-isv',
  loader: tasaIsvLoader,
  action: fijarTasaIsvAction,
  Component: TasaIsvPage,
  ErrorBoundary: FacturacionErrorBoundary,
}
