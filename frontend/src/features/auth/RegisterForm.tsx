import { useForm } from 'react-hook-form'
import AuthForm, { AuthSwitch, PreviewLink } from './components/AuthForm.tsx'
import FormField from './components/FormField.tsx'
import PasswordField from './components/PasswordField.tsx'
import Icon from './components/Icon.tsx'
import { useFocusAfterNavigation } from './useFocusAfterNavigation.ts'
import { emailRules, phoneRules } from './validation.ts'
import type { RegisterValues } from './types.ts'

export default function RegisterForm() {
  const autoFocus = useFocusAfterNavigation()
  const form = useForm<RegisterValues>({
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
    getValues,
    formState: { errors },
  } = form

  return (
    <>
      <title>Crear cuenta — Equitrak</title>
      <AuthForm form={form} id="sign-up" label="Crear cuenta">
        <div className="fields-grid">
          <FormField
            id="reg-name"
            label="Nombre y apellido"
            icon="user"
            {...register('name', {
              validate: (value) =>
                Boolean(value.trim()) || 'Por favor, ingrese su nombre y apellido.',
            })}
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
            {...register('email', emailRules)}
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
            {...register('phone', phoneRules)}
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
            {...register('password', {
              required: 'Por favor, ingrese su contraseña.',
              minLength: { value: 8, message: 'La contraseña debe tener al menos 8 caracteres.' },
            })}
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
            required
            error={errors.password?.message}
          />
          <PasswordField
            id="reg-password-confirm"
            label="Confirmar contraseña"
            {...register('passwordConfirm', {
              required: 'Por favor, confirme su contraseña.',
              validate: (value) =>
                value === getValues('password') ||
                'Las contraseñas no coinciden. Por favor, verifíquelas.',
            })}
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
            {...register('terms', {
              required:
                'Debe aceptar los Términos del servicio y la Política de privacidad para continuar.',
            })}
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
