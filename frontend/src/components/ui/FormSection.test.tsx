import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import FormSection, { FormSectionFull } from './FormSection.tsx'

describe('FormSection', () => {
  it('agrupa sus campos con el título como nombre, sin leer el número decorativo', () => {
    render(
      <form>
        <FormSection number={1} title="Cliente y obra" description="Elija un cliente activo.">
          <label htmlFor="obra">Obra</label>
          <input id="obra" />
          <FormSectionFull>
            <label htmlFor="nota">Nota</label>
            <textarea id="nota" />
          </FormSectionFull>
        </FormSection>
      </form>,
    )

    const grupo = screen.getByRole('group', { name: 'Cliente y obra' })
    expect(within(grupo).getByLabelText('Obra')).toBeInTheDocument()
    expect(within(grupo).getByLabelText('Nota')).toBeInTheDocument()
    expect(within(grupo).getByText('1')).toHaveAttribute('aria-hidden', 'true')
    expect(grupo).toHaveAccessibleDescription('Elija un cliente activo.')
  })
})
