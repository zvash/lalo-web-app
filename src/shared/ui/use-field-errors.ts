import { useRef, useState, useCallback } from 'react';
import { fieldErrorsOf, type FieldErrors } from '@/shared/i18n';
/** Field errors of one form, and focus on the first wrong field (C8, C12). */
export function useFieldErrors() {
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const show = useCallback(
    (problems: readonly { readonly field: string; readonly reason: string }[]) => {
      setErrors(fieldErrorsOf(problems));
      const first = problems[0];
      if (first !== undefined) {
        const control = formRef.current?.elements.namedItem(first.field);
        if (control instanceof HTMLElement) control.focus();
      }
    },
    [],
  );
  return { formRef, errors, show };
}
