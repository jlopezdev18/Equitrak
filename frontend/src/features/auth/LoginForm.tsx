import { zodResolver } from '@hookform/resolvers/zod'
import { loginSchema, type DatosLogin } from '@equitrak/shared'
import AuthForm, { AuthSwitch, PreviewButton } from './components/AuthForm.tsx'
import FormField from './components/FormField.tsx'
import PasswordField from './components/PasswordField.tsx'
import Icon from './components/Icon.tsx'
import { useAuthForm } from './useAuthForm.ts'
import { useFocusAfterNavigation } from './useFocusAfterNavigation.ts'

export default function LoginForm() {
  const autoFocus = useFocusAfterNavigation()
  const { form, fetcher } = useAuthForm<DatosLogin>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '', remember: false },
    mode: 'onSubmit',
    reValidateMode: 'onSubmit',
  })
  const {
    register,
    formState: { errors },
  } = form

  return (
    <>
      <title>Iniciar sesión — Equitrak</title>
      <AuthForm form={form} fetcher={fetcher} id="sign-in" label="Iniciar sesión">
        {/* JOS-73: se entra con el correo o con el teléfono; los empleados pueden no tener correo. */}
        <FormField
          id="identifier"
          label="Correo o teléfono"
          icon="user"
          {...register('identifier')}
          type="text"
          autoComplete="username"
          placeholder="Ingrese su correo o teléfono"
          required
          autoFocus={autoFocus}
          error={errors.identifier?.message}
        />
        <PasswordField
          id="password"
          label="Contraseña"
          {...register('password')}
          autoComplete="current-password"
          placeholder="Ingrese su contraseña"
          required
          error={errors.password?.message}
        />
        <div className="options">
          <label className="remember">
            <input type="checkbox" {...register('remember')} />
            <span>Recordarme</span>
          </label>
          {/* ADR 0006: un admin genera una contraseña temporal desde «Personal». */}
          <PreviewButton message="Comuníquese con un administrador para que le genere una contraseña temporal.">
            ¿Olvidó su contraseña?
          </PreviewButton>
        </div>
        <button className="submit" type="submit">
          Iniciar sesión <Icon name="arrow" />
        </button>
        <AuthSwitch prompt="¿No tiene una cuenta?" to="/registro">
          Regístrese aquí
        </AuthSwitch>
      </AuthForm>
    </>
  )
}
