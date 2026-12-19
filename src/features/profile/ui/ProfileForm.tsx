import { useState, useMemo, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Me } from '@/shared/api';
import { useRuntimeConfig } from '@/shared/config';
import { notify } from '@/shared/lib/notifications';
import { errorKey, serverFieldProblems } from '@/shared/i18n';
import { TextField, SelectField, useFieldErrors } from '@/shared/ui';
import { useUpdateMeMutation } from '../api/mutations';
import { toMePatch, checkProfileFields, type ProfileFormValues } from '../model/profile-form';
import { deviceTimeZone, timeZoneOptions } from '../model/time-zones';
export function ProfileForm({ me }: { readonly me: Me }) {
  const { t } = useTranslation();
  const config = useRuntimeConfig();
  const current: ProfileFormValues = {
    fullName: me.fullName,
    displayName: me.displayName,
    timeZone: me.timeZone,
  };
  const [values, setValues] = useState(current); // once; the page gives key={me.userId}
  const update = useUpdateMeMutation();
  const { formRef, errors, show } = useFieldErrors();
  const zones = useMemo(() => timeZoneOptions(me.timeZone), [me.timeZone]);
  const device = deviceTimeZone();
  const patch = toMePatch(current, values);
  const dirty = Object.keys(patch).length > 0;

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || update.isPending) return;
    const problems = checkProfileFields(patch);
    show(problems);
    if (problems.length > 0) return;
    update.mutate(patch, {
      onSuccess: () => {
        notify({ kind: 'success', key: 'profile.saved' });
      },
      onError: (error) => {
        show(serverFieldProblems(error));
      },
    });
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-5">
      <TextField
        name="fullName"
        label={t('profile.fullName')}
        dir="auto"
        autoComplete="name"
        value={values.fullName}
        error={errors.fullName && t(errors.fullName)}
        onChange={(event) => {
          setValues({ ...values, fullName: event.target.value });
        }}
      />
      <TextField
        name="displayName"
        label={t('profile.displayName')}
        hint={t('profile.displayNameHint')}
        dir="auto"
        autoComplete="nickname"
        value={values.displayName}
        error={errors.displayName && t(errors.displayName)}
        onChange={(event) => {
          setValues({ ...values, displayName: event.target.value });
        }}
      />
      <TextField
        name="email"
        label={t('profile.email')}
        dir="ltr"
        readOnly
        value={me.email}
        hint={
          <a
            href={`${config.oidc.authority}/account`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent underline"
          >
            {t('profile.changeEmail')}
          </a>
        }
      />
      <SelectField
        name="timeZone"
        label={t('profile.timeZone')}
        dir="ltr"
        value={values.timeZone}
        options={zones.map((zone) => ({ value: zone, label: zone }))}
        error={errors.timeZone && t(errors.timeZone)}
        onChange={(event) => {
          setValues({ ...values, timeZone: event.target.value });
        }}
      />
      {device !== null && device !== values.timeZone && zones.includes(device) && (
        <button
          type="button"
          onClick={() => {
            setValues({ ...values, timeZone: device });
          }}
          className="self-start text-accent underline"
        >
          {t('profile.useDeviceTimeZone')} <bdi dir="ltr">({device})</bdi>
        </button>
      )}
      {update.isError && Object.keys(errors).length === 0 && (
        <p role="alert" className="text-danger">
          {t(errorKey(update.error))}
        </p>
      )}
      <button
        type="submit"
        disabled={!dirty || update.isPending}
        className="self-start rounded-lg bg-accent px-5 py-2 font-semibold text-on-accent hover:bg-accent-strong disabled:opacity-60"
      >
        {update.isPending ? t('orgSettings.saving') : t('orgSettings.save')}
      </button>
    </form>
  );
}
