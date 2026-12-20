import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

interface FrameProps {
  readonly label: string;
  readonly hint?: ReactNode;
  readonly error?: string | undefined;
}

/** Ties the label, the hint and the error to one control (C8). */
function useFieldIds(given: string | undefined, hint: unknown, error: unknown) {
  const generated = useId();
  const id = given ?? generated;
  const parts = [
    hint === undefined ? null : `${id}-hint`,
    error === undefined ? null : `${id}-error`,
  ];
  const describedBy = parts.filter((part) => part !== null).join(' ');
  return { id, describedBy: describedBy === '' ? undefined : describedBy };
}

function Frame(props: FrameProps & { readonly id: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={props.id} className="font-medium text-ink">
        {props.label}
      </label>
      {props.children}
      {props.hint !== undefined && (
        <p id={`${props.id}-hint`} className="text-sm text-ink-muted">
          {props.hint}
        </p>
      )}
      {props.error !== undefined && (
        <p id={`${props.id}-error`} className="text-sm text-danger">
          {props.error}
        </p>
      )}
    </div>
  );
}

const editable =
  'rounded-md border border-line bg-surface px-3 py-2 text-ink read-only:bg-surface-muted read-only:text-ink-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none aria-[invalid=true]:border-danger';

export function TextField({
  label,
  hint,
  error,
  id,
  ...input
}: FrameProps & { ref?: Ref<HTMLInputElement> } & Omit<
    InputHTMLAttributes<HTMLInputElement>,
    'className'
  >) {
  const ids = useFieldIds(id, hint, error);
  return (
    <Frame id={ids.id} label={label} hint={hint} error={error}>
      <input
        {...input}
        id={ids.id}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={ids.describedBy}
        className={editable}
      />
    </Frame>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  id,
  ...textarea
}: FrameProps & { ref?: Ref<HTMLTextAreaElement> } & Omit<
    TextareaHTMLAttributes<HTMLTextAreaElement>,
    'className'
  >) {
  const ids = useFieldIds(id, hint, error);
  return (
    <Frame id={ids.id} label={label} hint={hint} error={error}>
      <textarea
        {...textarea}
        id={ids.id}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={ids.describedBy}
        className={editable}
      />
    </Frame>
  );
}

export function SelectField({
  label,
  hint,
  error,
  id,
  options,
  ...select
}: FrameProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> & {
    readonly options: readonly { readonly value: string; readonly label: string }[];
  }) {
  const ids = useFieldIds(id, hint, error);
  return (
    <Frame id={ids.id} label={label} hint={hint} error={error}>
      {/* No read-only: style here: a <select> always matches :read-only. */}
      <select
        {...select}
        id={ids.id}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={ids.describedBy}
        className="rounded-md border border-line bg-surface px-3 py-2 text-ink focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Frame>
  );
}

export function RadioGroupField<T extends string>(props: {
  legend: string;
  name: string;
  value: T;
  options: readonly { value: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <fieldset disabled={props.disabled}>
      <legend className="mb-2 font-medium">{props.legend}</legend>
      {props.options.map(({ value, label, hint }) => (
        <div key={value} className="py-1">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name={props.name}
              value={value}
              checked={props.value === value}
              aria-describedby={hint ? id + value : undefined}
              onChange={() => {
                props.onChange(value);
              }}
            />
            {label}
          </label>
          {hint && (
            <p className="ms-5 text-sm text-ink-muted" id={id + value}>
              {hint}
            </p>
          )}
        </div>
      ))}
    </fieldset>
  );
}
