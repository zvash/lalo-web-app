import { can } from '../model/permissions';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Organization } from '@/shared/api';
import { notify } from '@/shared/lib/notifications';
import { errorKey, serverFieldProblems } from '@/shared/i18n';
import { TextField, TextAreaField, useFieldErrors } from '@/shared/ui';
import { useUpdateOrganizationMutation } from '../api/mutations';
import { toUpdatePatch, checkOrgFields, type OrgFormValues } from '../model/org-form';
export function OrgSettingsForm({ org }: { readonly org: Organization }) {
  const { t } = useTranslation();
  // Starts from the server values ONCE; the page gives it key={org.id} (C8).
  const [values, setValues] = useState<OrgFormValues>({
    name: org.name,
    slug: org.slug,
    description: org.description ?? '',
  });
  const canEdit = can(org.role, 'org.update'); // ORG-02
  const canEditSlug = can(org.role, 'org.updateSlug'); // ORG-02, PRD section 8
  const update = useUpdateOrganizationMutation(org.id);
  const { formRef, errors, show } = useFieldErrors();
  const patch = toUpdatePatch(org, values, canEditSlug); // compared with the CURRENT cache value
  const dirty = Object.keys(patch).length > 0;

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || !dirty || update.isPending) return;
    const problems = checkOrgFields(patch);
    show(problems);
    if (problems.length > 0) return;
    update.mutate(patch, {
      onSuccess: () => {
        notify({ kind: 'success', key: 'orgSettings.saved' });
      },
      onError: (error) => {
        show(serverFieldProblems(error, { SLUG_TAKEN: 'slug' }));
      },
    });
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-5">
      {!canEdit && <p className="text-ink-muted">{t('orgSettings.readOnly')}</p>}
      <TextField
        name="name"
        label={t('orgForm.name')}
        dir="auto"
        readOnly={!canEdit}
        value={values.name}
        error={errors.name && t(errors.name)}
        onChange={(event) => {
          setValues({ ...values, name: event.target.value });
        }}
      />
      <TextField
        name="slug"
        label={t('orgForm.slug')}
        dir="ltr"
        readOnly={!canEditSlug}
        spellCheck={false}
        value={values.slug}
        hint={canEditSlug ? t('orgForm.slugHint') : t('orgSettings.slugOwnerOnly')}
        error={errors.slug && t(errors.slug)}
        onChange={(event) => {
          setValues({ ...values, slug: event.target.value });
        }}
      />
      <TextAreaField
        name="description"
        label={t('orgForm.description')}
        dir="auto"
        rows={3}
        readOnly={!canEdit}
        value={values.description}
        error={errors.description && t(errors.description)}
        onChange={(event) => {
          setValues({ ...values, description: event.target.value });
        }}
      />
      {update.isError && Object.keys(errors).length === 0 && (
        <p role="alert" className="text-danger">
          {t(errorKey(update.error))}
        </p>
      )}
      {canEdit && (
        <button
          type="submit"
          disabled={!dirty || update.isPending}
          className="self-start rounded-lg bg-accent px-5 py-2 font-semibold text-on-accent hover:bg-accent-strong disabled:opacity-60"
        >
          {update.isPending ? t('orgSettings.saving') : t('orgSettings.save')}
        </button>
      )}
    </form>
  );
}
