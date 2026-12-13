import ButtonLink from '../../components/ui/ButtonLink.tsx'

/** Aviso dentro del layout cuando la API no devuelve la lista del personal. */
export default function PersonalErrorBoundary() {
  return (
    <div className="personal-page">
      <title>No se pudo cargar el personal — Equitrak</title>
      <h1>No se pudo cargar el personal</h1>
      <p>Revise su conexión e inténtelo de nuevo en unos momentos.</p>
      <ButtonLink variant="secondary" to="/personal">
        Volver a intentarlo
      </ButtonLink>
    </div>
  )
}
