import { filtrosDePago } from '@equitrak/shared'
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import { etiquetasDelFiltroDePago, filtroDePagoDe } from './formato.ts'
import Button from '../../components/ui/Button.tsx'

/** Valor del formulario, como el parámetro de la URL; '' es «todas». */
interface ValoresFiltro {
  pago: string
}

/**
 * Filtro de la lista por pago: las pagadas o las que tienen saldo pendiente.
 * El valor vive en la URL (`?pago=`): filtrar vuelve a la primera página.
 */
export default function FiltroPorPago() {
  const [searchParams, setSearchParams] = useSearchParams()
  // `values` mantiene el formulario igual que la URL, también al volver atrás.
  const { register, handleSubmit } = useForm<ValoresFiltro>({
    values: { pago: filtroDePagoDe(searchParams.get('pago')) ?? '' },
  })
  const pagoId = useId()

  function filtrar({ pago }: ValoresFiltro) {
    setSearchParams(pago ? new URLSearchParams({ pago }) : new URLSearchParams())
  }

  return (
    <form
      className="facturas-filtros"
      role="search"
      aria-label="Filtrar facturas"
      noValidate
      onSubmit={handleSubmit(filtrar)}
    >
      <div className="facturas-field">
        <label htmlFor={pagoId}>Pago</label>
        <select id={pagoId} {...register('pago')}>
          <option value="">Todas</option>
          {filtrosDePago.map((filtro) => (
            <option key={filtro} value={filtro}>
              {etiquetasDelFiltroDePago[filtro]}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit">Filtrar</Button>
    </form>
  )
}
