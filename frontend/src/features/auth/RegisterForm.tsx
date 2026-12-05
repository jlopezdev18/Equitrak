import { zodResolver } from '@hookform/resolvers/zod'
import { registroSchema, type DatosRegistro } from '@equitrak/shared'
import AuthForm, { AuthSwitch, PreviewLink } from './components/AuthForm.tsx'
import FormField from './components/FormField.tsx'
import PasswordField from './components/PasswordField.tsx'
import Icon from './components/Icon.tsx'
import { useAuthForm } from './useAuthForm.ts'
import { useFocusAfterNavigation } from './useFocusAfterNavigation.ts'

export default function RegisterForm() {
  const autoFocus = useFocusAfterNavigation()
  const { form, fetcher } = useAuthForm<DatosRegistro>({
    resolver: zodResolver(registroSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      passwordConfirm: '',
      terms: false,
    },
    mode: 'onSubmit',
    reValidateMode: 'onSubmit',
  })
  const {
    register,
    formState: { errors },
  } = form

  return (
    <>
      <title>Crear cuenta — Equitrak</title>
      <AuthForm form={form} fetcher={fetcher} id="sign-up" label="Crear cuenta">
        <div className="fields-grid">
          <FormField
            id="reg-name"
            label="Nombre y apellido"
            icon="user"
            {...register('name')}
            type="text"
            autoComplete="name"
            placeholder="Ej. Carlos Martínez"
            required
            autoFocus={autoFocus}
            error={errors.name?.message}
          />
          <FormField
            id="reg-email"
            label="Correo electrónico"
            icon="mail"
            {...register('email')}
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="correo@ejemplo.com"
            required
            error={errors.email?.message}
          />
          <FormField
            id="reg-phone"
            label="Teléfono de contacto"
            icon="phone"
            {...register('phone')}
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder="+504 9999-0000"
            required
            error={errors.phone?.message}
          />
          <PasswordField
            id="reg-password"
            label="Contraseña"
            {...register('password')}
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
            required
            error={errors.password?.message}
          />
          <PasswordField
            id="reg-password-confirm"
            label="Confirmar contraseña"
            {...register('passwordConfirm')}
            revealLabel="confirmación de contraseña"
            autoComplete="new-password"
            placeholder="Repita la contraseña"
            required
            error={errors.passwordConfirm?.message}
          />
        </div>
        <label className="terms-check">
          <input
            type="checkbox"
            required
            {...register('terms')}
            aria-invalid={Boolean(errors.terms) || undefined}
            aria-describedby={errors.terms ? 'terms-error' : undefined}
          />
          <span>
            Acepto los{' '}
            <PreviewLink href="#terminos" message="Vista previa de los Términos del servicio.">
              Términos del servicio
            </PreviewLink>{' '}
            y la{' '}
            <PreviewLink href="#privacidad" message="Vista previa de la Política de privacidad.">
              Política de privacidad
            </PreviewLink>{' '}
            de Equitrak.
          </span>
        </label>
        {errors.terms?.message ? (
          <span id="terms-error" className="field-error">
            {errors.terms.message}
          </span>
        ) : null}
        <button className="submit" type="submit">
          Crear cuenta <Icon name="arrow" />
        </button>
        <AuthSwitch prompt="¿Ya tiene una cuenta?" to="/login">
          Inicie sesión aquí
        </AuthSwitch>
      </AuthForm>
    </>
  )
}
