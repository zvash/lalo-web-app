import { useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Organization } from '@/shared/api';
import { errorKey, serverFieldProblems } from '@/shared/i18n';
import { nextAttempt, type IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import { TextAreaField, TextField, useFieldErrors } from '@/shared/ui';
import { useCreateOrganizationMutation } from '../api/mutations';
import {
  checkOrgFields,
  toCreateBody,
  type CreateOrgBody,
  type OrgFormValues,
} from '../model/org-form';
import { suggestSlug } from '../model/slug';

export function CreateOrganizationForm({
  onCreated,
}: {
  readonly onCreated: (org: Organization) => void;
}) {
  const { t } = useTranslation();
  const create = useCreateOrganizationMutation();
  const [values, setValues] = useState<OrgFormValues>({ name: '', slug: '', description: '' });
  const [slugEdited, setSlugEdited] = useState(false);
  const attempt = useRef<IdempotentAttempt<CreateOrgBody> | null>(null); // no re-render needed
  const { formRef, errors, show } = useFieldErrors();

  // Derived during render (C8): until the person types a short name, it follows the name.
  const slug = slugEdited ? values.slug : suggestSlug(values.name);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (create.isPending) return;
    const body = toCreateBody({ ...values, slug });
    const problems = checkOrgFields(body);
    show(problems);
    if (problems.length > 0) return;
    attempt.current = nextAttempt(attempt.current, body); // one key per action; the same body keeps it (C5)
    create.mutate(attempt.current, {
      onSuccess: (org) => {
        attempt.current = null;
        onCreated(org);
      },
      onError: (error) => {
        show(serverFieldProblems(error, { SLUG_TAKEN: 'slug' }));
      },
    });
  }

  const hasFieldErrors = Object.keys(errors).length > 0;
  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-5">
      <TextField
        name="name"
        label={t('orgForm.name')}
        dir="auto"
        autoComplete="organization"
        value={values.name}
        error={errors.name && t(errors.name)}
        onChange={(event) => {
          setValues({ ...values, name: event.target.value });
        }}
      />
      <TextField
        name="slug"
        label={t('orgForm.slug')}
        hint={t('orgForm.slugHint')}
        dir="ltr"
        spellCheck={false}
        autoCapitalize="none"
        autoComplete="off"
        value={slug}
        error={errors.slug && t(errors.slug)}
        onChange={(event) => {
          setSlugEdited(true);
          setValues({ ...values, slug: event.target.value });
        }}
      />
      <TextAreaField
        name="description"
        label={t('orgForm.description')}
        rows={3}
        dir="auto"
        value={values.description}
        error={errors.description && t(errors.description)}
        onChange={(event) => {
          setValues({ ...values, description: event.target.value });
        }}
      />
      {create.isError && !hasFieldErrors && (
        <p role="alert" className="text-danger">
          {t(errorKey(create.error))}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={create.isPending}
          className="rounded-lg bg-accent px-5 py-2 font-semibold text-on-accent hover:bg-accent-strong disabled:opacity-60"
        >
          {create.isPending ? t('orgForm.creating') : t('orgForm.create')}
        </button>
        <Link to="/workspaces" className="rounded-lg border border-line px-5 py-2">
          {t('common.cancel')}
        </Link>
      </div>
    </form>
  );
}
