import { zodResolver } from '@hookform/resolvers/zod'
import {
  aperturaOrdenSchema,
  tiposMantenimiento,
  type DatosApertura,
  type EquipoParaOrden,
  type ValoresApertura,
} from '@equitrak/shared'
import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { useActionData, useNavigation, useSubmit } from 'react-router'
import { toFieldErrors } from '../catalogo/equipos/errores-del-servidor.ts'
import type { ClientActionResult } from '../clientes/types.ts'
import { CampoAreaDeTexto, CampoSeleccion } from './campos.tsx'
import { tipoLabels } from './formato.ts'
import ActionBar from '../../components/ui/ActionBar.tsx'
import Button from '../../components/ui/Button.tsx'
import ButtonLink from '../../components/ui/ButtonLink.tsx'
import FormSection, { FormSectionFull } from '../../components/ui/FormSection.tsx'

interface AperturaFormProps {
  equipos: EquipoParaOrden[]
  /** Equipo elegido al llegar desde su detalle, como texto del `<select>`. */
  equipoId: string
  /** Adónde lleva «Cancelar»: el detalle del equipo o la lista de órdenes. */
  cancelTo: string
}

/** «EXC-001 · Excavadora CAT 320», con «(en mantenimiento)» si ya lo está. */
function opcionDelEquipo({ codigoInterno, nombre, estadoFisico }: EquipoParaOrden): string {
  const etiqueta = `${codigoInterno} · ${nombre}`
  return estadoFisico === 'en_mantenimiento' ? `${etiqueta} (en mantenimiento)` : etiqueta
}

/**
 * Formulario para abrir una orden, unido a la action de su ruta, en dos
 * secciones: el equipo y el tipo, y el trabajo a realizar. Valida con el
 * esquema de `shared` y muestra junto a cada campo los errores de la API, como
 * el de un equipo alquilado, con el foco en el primero.
 */
export default function AperturaForm({ equipos, equipoId, cancelTo }: AperturaFormProps) {
  const result = useActionData<ClientActionResult>()
  const fieldErrors = result?.fieldErrors
  // react-hook-form aplica `errors` y enfoca su primer campo cada vez que cambia su referencia.
  const serverErrors = useMemo(() => toFieldErrors<ValoresApertura>(fieldErrors), [fieldErrors])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresApertura, unknown, DatosApertura>({
    resolver: zodResolver(aperturaOrdenSchema),
    defaultValues: { equipoId, tipo: '', descripcion: '' },
    errors: serverErrors,
  })
  const submit = useSubmit()
  const submitting = useNavigation().state === 'submitting'

  return (
    <form
      className="mantenimiento-form mantenimiento-form-secciones"
      aria-label="Abrir orden de mantenimiento"
      noValidate
      onSubmit={handleSubmit((values) =>
        submit(values, { method: 'post', encType: 'application/json' }),
      )}
    >
      {equipos.length === 0 ? (
        <p className="mantenimiento-aviso">
          No hay equipos disponibles ni en mantenimiento sin orden: no se puede abrir ninguna.
        </p>
      ) : null}
      <FormSection number={1} title="Equipo y tipo de orden">
        <CampoSeleccion label="Equipo" {...register('equipoId')} error={errors.equipoId?.message}>
          <option value="">Elija un equipo</option>
          {equipos.map((equipo) => (
            <option key={equipo.id} value={String(equipo.id)}>
              {opcionDelEquipo(equipo)}
            </option>
          ))}
        </CampoSeleccion>
        <CampoSeleccion label="Tipo" {...register('tipo')} error={errors.tipo?.message}>
          <option value="">Elija el tipo</option>
          {tiposMantenimiento.map((tipo) => (
            <option key={tipo} value={tipo}>
              {tipoLabels[tipo]}
            </option>
          ))}
        </CampoSeleccion>
      </FormSection>
      <FormSection number={2} title="Trabajo a realizar" columns={1}>
        <CampoAreaDeTexto
          label="Descripción"
          {...register('descripcion')}
          rows={4}
          placeholder="Ej. Cambio de mangueras hidráulicas…"
          error={errors.descripcion?.message}
        />
        <FormSectionFull>
          <p className="mantenimiento-hint">
            El equipo pasará a «En mantenimiento» hasta que se cierre la orden.
          </p>
        </FormSectionFull>
      </FormSection>
      {result?.type === 'error' ? (
        <div className="mantenimiento-message" role="alert">
          {result.message}
        </div>
      ) : null}
      <ActionBar>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Abriendo…' : 'Abrir orden'}
        </Button>
        <ButtonLink variant="secondary" to={cancelTo}>
          Cancelar
        </ButtonLink>
      </ActionBar>
    </form>
  )
}
