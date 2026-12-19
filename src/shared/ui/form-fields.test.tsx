import { useFieldErrors } from './use-field-errors';
import { it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TextField, TextAreaField, SelectField } from './form-fields';
it('TRD 8.8: labels each control and describes hints before errors', () => {
  render(
    <>
      <TextField label="Name" hint="Hint" error="Problem" />
      <TextAreaField label="Description" error="Problem" />
      <SelectField label="Zone" options={[{ value: 'UTC', label: 'UTC' }]} error="Problem" />
    </>,
  );
  expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Hint Problem');
  for (const label of ['Name', 'Description', 'Zone'])
    expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true');
});
function Example() {
  const { formRef, show } = useFieldErrors();
  return (
    <form ref={formRef}>
      <TextField label="Name" name="name" />
      <TextField label="Slug" name="slug" />
      <button
        type="button"
        onClick={() => {
          show([
            { field: 'slug', reason: 'SIZE' },
            { field: 'name', reason: 'SIZE' },
          ]);
        }}
      >
        Check
      </button>
    </form>
  );
}
it('TRD 8.8: focuses the first wrong field', () => {
  render(<Example />);
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByLabelText('Slug')).toHaveFocus();
});
