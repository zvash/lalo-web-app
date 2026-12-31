import { useState, type SubmitEvent } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { PersonName } from '@/shared/api';
import { normalizeUsername } from '@/shared/lib/username';
import { notify } from '@/shared/lib/notifications';
import { serverFieldProblems, errorKey } from '@/shared/i18n';
import { Dialog, TextField, useFieldErrors } from '@/shared/ui';
import { checkNames, normalizeNickname, toNamesPatch, type OwnNames } from '../model/own-names';
import { useUpdateOwnNamesMutation } from '../api/mutations';
import { MemberName } from './MemberName';
export function OwnNamesDialog(props: {
  readonly workspaceId: string;
  readonly orgName: string;
  readonly current: PersonName; // my newest names (usePerson)
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  const save = useUpdateOwnNamesMutation(props.workspaceId);
  function close() {
    save.reset();
    props.onClose();
  }
  return (
    <Dialog
      open={props.open}
      onClose={close}
      busy={save.isPending}
      title={
        <Trans
          i18nKey="names.title"
          values={{ org: props.orgName }}
          components={{ name: <bdi /> }}
        />
      }
    >
      <OwnNamesForm {...props} onClose={close} save={save} />
    </Dialog>
  );
}

function OwnNamesForm({
  current,
  onClose,
  save,
}: {
  current: PersonName;
  onClose: () => void;
  save: ReturnType<typeof useUpdateOwnNamesMutation>;
}) {
  const { t } = useTranslation();
  // Starts from my names ONCE: the dialog renders this only while open (D4).
  const [values, setValues] = useState({
    username: current.username ?? '',
    nickname: current.nickname ?? '',
  });
  const { formRef, errors, show } = useFieldErrors();
  const own: OwnNames = { username: current.username ?? '', nickname: current.nickname };
  const preview: PersonName = {
    ...current,
    username: normalizeUsername(values.username),
    nickname: normalizeNickname(values.nickname) || null,
  };

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const patch = toNamesPatch(own, values);
    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    } // nothing changed: no request
    const problems = checkNames(patch);
    show(problems); // focuses the first wrong field
    if (problems.length > 0) return;
    save.mutate(patch, {
      onSuccess: () => {
        notify({ kind: 'success', key: 'names.saved' });
        onClose();
      },
      onError: (error) => {
        show(serverFieldProblems(error, { USERNAME_TAKEN: 'username' }));
      },
    });
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        readOnly={save.isPending}
        name="username"
        label={t('names.username')}
        dir="ltr"
        autoComplete="off"
        spellCheck={false}
        hint={t('names.usernameHint')}
        value={values.username}
        error={errors.username && t(errors.username)}
        onChange={(event) => {
          setValues({ ...values, username: event.target.value });
        }}
      />
      <TextField
        readOnly={save.isPending}
        name="nickname"
        label={t('names.nickname')}
        dir="auto"
        hint={t('names.nicknameHint')}
        value={values.nickname}
        error={errors.nickname && t(errors.nickname)}
        onChange={(event) => {
          setValues({ ...values, nickname: event.target.value });
        }}
      />
      <p className="text-sm text-ink-muted">
        {t('names.preview')}{' '}
        <bdi>
          <MemberName person={preview} />
        </bdi>{' '}
        {/* @username while the nickname has < 2 visible characters (Q6) */}
      </p>
      {save.isError && Object.keys(errors).length === 0 && (
        <p role="alert" className="text-danger">
          {t(errorKey(save.error))}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onClose} disabled={save.isPending}>
          {t('common.cancel')}
        </button>
        <button
          className="rounded-lg bg-accent px-4 py-2 text-on-accent disabled:opacity-60"
          type="submit"
          disabled={save.isPending}
        >
          {save.isPending ? t('names.saving') : t('names.save')}
        </button>
      </div>
    </form>
  );
}
