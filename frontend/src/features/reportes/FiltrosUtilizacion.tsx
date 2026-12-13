import { zodResolver } from '@hookform/resolvers/zod'
import {
  agrupacionesUtilizacion,
  consultaUtilizacionSchema,
  hoyEnTegucigalpa,
  type ConsultaUtilizacion,
  type ValoresConsultaUtilizacion,
} from '@equitrak/shared'
import { useForm } from 'react-hook-form'
import { useNavigation, useSearchParams } from 'react-router'
import { CampoSeleccion, CampoTexto } from './campos.tsx'
import { agrupacionLabels } from './formato.ts'
import Button from '../../components/ui/Button.tsx'

/**
 * Rango de fechas y agrupación del reporte. Valida con el esquema de `shared`, el
 * mismo que la API, y deja la consulta en la URL: el loader la vuelve a pedir.
 */
export default function FiltrosUtilizacion({ consulta }: { consulta: ConsultaUtilizacion }) {
  const [, setSearchParams] = useSearchParams()
  // `values` mantiene el formulario igual que la consulta mostrada, también al volver atrás.
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresConsultaUtilizacion, unknown, ConsultaUtilizacion>({
    resolver: zodResolver(consultaUtilizacionSchema),
    values: consulta,
  })
  const loading = useNavigation().state === 'loading'

  function consultar({ desde, hasta, agrupar }: ConsultaUtilizacion) {
    setSearchParams({ desde, hasta, agrupar })
  }

  return (
    <form
      className="reportes-filtros"
      role="search"
      aria-label="Rango del reporte"
      noValidate
      onSubmit={handleSubmit(consultar)}
    >
      <CampoTexto label="Desde" type="date" {...register('desde')} error={errors.desde?.message} />
      <CampoTexto
        label="Hasta"
        type="date"
        max={hoyEnTegucigalpa()}
        {...register('hasta')}
        error={errors.hasta?.message}
      />
      <CampoSeleccion label="Agrupar por" {...register('agrupar')} error={errors.agrupar?.message}>
        {agrupacionesUtilizacion.map((agrupacion) => (
          <option key={agrupacion} value={agrupacion}>
            {agrupacionLabels[agrupacion]}
          </option>
        ))}
      </CampoSeleccion>
      <Button type="submit" disabled={loading}>
        Consultar
      </Button>
    </form>
  )
}
