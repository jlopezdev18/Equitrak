import { zodResolver } from '@hookform/resolvers/zod'
import { cambioContrasenaSchema, type DatosCambioContrasena } from '@equitrak/shared'
import { useLoaderData } from 'react-router'
import AuthForm from './components/AuthForm.tsx'
import Icon from './components/Icon.tsx'
import PasswordField from './components/PasswordField.tsx'
import SignOutLink from './components/SignOutLink.tsx'
import type { requireTemporaryPassword } from './session.ts'
import { useAuthForm } from './useAuthForm.ts'

/**
 * Pantalla obligatoria tras entrar con una contraseña temporal (ADR 0006): la API
 * rechaza todo lo demás hasta que se cambie. Sigue el diseño de la plantilla del
 * login, con las reglas de contraseña del registro.
 */
export default function ChangePasswordForm() {
  const { nombreCompleto } = useLoaderData<typeof requireTemporaryPassword>()
  const { form, fetcher } = useAuthForm<DatosCambioContrasena>({
    resolver: zodResolver(cambioContrasenaSchema),
    defaultValues: { password: '', passwordConfirm: '' },
    mode: 'onSubmit',
    reValidateMode: 'onSubmit',
  })
  const {
    register,
    formState: { errors },
  } = form

  return (
    <>
      <title>Cambiar contraseña — Equitrak</title>
      <p className="auth-intro">
        {nombreCompleto}, su contraseña es temporal. Elija una contraseña nueva para continuar.
      </p>
      <AuthForm form={form} fetcher={fetcher} id="change-password" label="Cambiar contraseña">
        <PasswordField
          id="new-password"
          label="Nueva contraseña"
          revealLabel="nueva contraseña"
          {...register('password')}
          autoComplete="new-password"
          placeholder="Mínimo 8 caracteres"
          required
          // Solo se llega aquí al iniciar sesión, y este formulario es lo único que
          // se puede hacer: el foco va directo al primer campo.
          autoFocus
          error={errors.password?.message}
        />
        <PasswordField
          id="new-password-confirm"
          label="Confirmar contraseña"
          revealLabel="confirmación de contraseña"
          {...register('passwordConfirm')}
          autoComplete="new-password"
          placeholder="Repita la contraseña nueva"
          required
          error={errors.passwordConfirm?.message}
        />
        <button className="submit" type="submit">
          Cambiar contraseña <Icon name="arrow" />
        </button>
      </AuthForm>
      <SignOutLink prompt="¿No desea cambiarla ahora?" />
    </>
  )
}
