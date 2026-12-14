import type { FiltroDePago } from '@equitrak/shared'
import { useSearchParams } from 'react-router'
import { etiquetasDelFiltroDePago, filtroDePagoDe } from './formato.ts'
import PestanasDeFiltro, { type Pestana } from '../../components/ui/PestanasDeFiltro.tsx'

/** Las pestañas en el orden en que se muestran; null es «Todas». */
const opciones: (FiltroDePago | null)[] = [null, 'pendiente', 'pagada']

/** La lista con ese filtro de pago: conserva los demás parámetros y vuelve a la primera página. */
function urlDelFiltro(searchParams: URLSearchParams, pago: FiltroDePago | null): string {
  const params = new URLSearchParams(searchParams)
  params.delete('pagina')
  if (pago) params.set('pago', pago)
  else params.delete('pago')
  return params.size > 0 ? `/facturas?${params}` : '/facturas'
}

/**
 * Filtro de la lista por pago en pestañas: «Todas», «Pendientes» (vigentes con
 * saldo) y «Pagadas». El valor vive en la URL (`?pago=`); cambiar de pestaña
 * vuelve a la primera página.
 */
export default function FiltroPorPago() {
  const [searchParams] = useSearchParams()
  const actual = filtroDePagoDe(searchParams.get('pago'))
  const pestanas: Pestana[] = opciones.map((pago) => ({
    etiqueta: pago ? etiquetasDelFiltroDePago[pago] : 'Todas',
    to: urlDelFiltro(searchParams, pago),
    actual: pago === actual,
  }))

  return (
    <PestanasDeFiltro
      etiqueta="Filtrar facturas"
      pestanas={pestanas}
      transicion="facturas-filtro-de-pago"
    />
  )
}
