import { zodResolver } from '@hookform/resolvers/zod'
import { consultaPorMesesSchema, hoyEnTegucigalpa, type ConsultaPorMeses } from '@equitrak/shared'
import { useForm } from 'react-hook-form'
import { useNavigation, useSearchParams } from 'react-router'
import { CampoTexto } from './campos.tsx'
import { atajosDeRango } from './rangos.ts'
import Button from '../../components/ui/Button.tsx'
import './FiltrosPorMeses.css'

/**
 * Rango de meses de los reportes de ingresos y de mantenimiento. Valida con el
 * esquema de `shared`, el mismo que la API, y deja la consulta en la URL: el
 * loader la vuelve a pedir. Los atajos ponen un rango habitual sin escribir los
 * meses; el que coincide con la consulta mostrada queda marcado.
 */
export default function FiltrosPorMeses({ consulta }: { consulta: ConsultaPorMeses }) {
  const [, setSearchParams] = useSearchParams()
  // `values` mantiene el formulario igual que la consulta mostrada, también al volver atrás.
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ConsultaPorMeses>({
    resolver: zodResolver(consultaPorMesesSchema),
    values: consulta,
  })
  const loading = useNavigation().state === 'loading'
  const hoy = hoyEnTegucigalpa()

  function consultar({ desde, hasta }: ConsultaPorMeses) {
    setSearchParams({ desde, hasta })
  }

  return (
    <form
      className="reportes-filtros reportes-filtros-meses"
      role="search"
      aria-label="Rango del reporte"
      noValidate
      onSubmit={handleSubmit(consultar)}
    >
      <CampoTexto label="Desde" type="month" {...register('desde')} error={errors.desde?.message} />
      <CampoTexto
        label="Hasta"
        type="month"
        max={hoy.slice(0, 7)}
        {...register('hasta')}
        error={errors.hasta?.message}
      />
      <Button type="submit" disabled={loading}>
        Consultar
      </Button>
      <div className="reportes-atajos" role="group" aria-label="Atajos de rango">
        {atajosDeRango(hoy).map(({ etiqueta, consulta: rango }) => (
          <Button
            key={etiqueta}
            type="button"
            variant="secondary"
            className="reportes-atajo"
            aria-pressed={rango.desde === consulta.desde && rango.hasta === consulta.hasta}
            onClick={() => consultar(rango)}
          >
            {etiqueta}
          </Button>
        ))}
      </div>
    </form>
  )
}
