import { useId } from 'react'
import { Link, useFetcher, useLoaderData } from 'react-router'
import type { ClientActionResult } from '../clientes/types.ts'
import { describirTasaVigente } from './formato.ts'
import type { tasaIsvLoader } from './loaders.ts'
import TasaIsvForm from './TasaIsvForm.tsx'

/**
 * Tasa de ISV con que se emiten las facturas (ADR 0012), solo para el admin.
 * Una tasa nueva se aplica a las facturas que se emitan desde ese momento: cada
 * factura guarda la suya.
 */
export default function TasaIsvPage() {
  const vigente = useLoaderData<typeof tasaIsvLoader>()
  const fetcher = useFetcher<ClientActionResult>()
  const formId = useId()

  return (
    <div className="facturas">
      <title>Tasa de ISV — Equitrak</title>
      <Link className="facturas-back" to="/facturas">
        Volver a facturas
      </Link>
      <h1>Tasa de ISV</h1>
      <p className="facturas-hint">{describirTasaVigente(vigente)}</p>
      <section className="facturas-section" aria-labelledby={formId}>
        <h2 id={formId}>Nueva tasa de ISV</h2>
        <p className="facturas-hint">
          Se aplica a las facturas que se emitan desde ahora. Las ya emitidas conservan la tasa con
          que se emitieron.
        </p>
        <TasaIsvForm fetcher={fetcher} tasa={vigente.tasa} labelledBy={formId} />
      </section>
      <p className="facturas-status" role="status">
        {fetcher.data?.type === 'success' ? fetcher.data.message : null}
      </p>
    </div>
  )
}
