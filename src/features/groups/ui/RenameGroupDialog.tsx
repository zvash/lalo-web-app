import { useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { isApiError } from '@/shared/api';
import { errorKey, fieldErrorKey, type FieldErrorKey } from '@/shared/i18n';
import { notify } from '@/shared/lib/notifications';
import { Dialog, TextField } from '@/shared/ui';
import { useRenameGroupMutation } from '../api/mutations';
import { checkGroupName, normalizeGroupName } from '../model/group-rules';

/** GRP-19: the creator changes the name. An unchanged name sends nothing (the server would answer 200 anyway). */
export function RenameGroupDialog(props: {
  readonly workspaceId: string;
  readonly conversationId: string;
  readonly currentName: string;
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  const { t } = useTranslation();
  const rename = useRenameGroupMutation(props.workspaceId, props.conversationId);
  const close = () => {
    rename.reset();
    props.onClose();
  };
  return (
    <Dialog
      open={props.open}
      onClose={close}
      busy={rename.isPending}
      title={t('groups.renameTitle')}
    >
      <RenameForm currentName={props.currentName} rename={rename} onDone={close} />
    </Dialog>
  );
}

function RenameForm({
  currentName,
  rename,
  onDone,
}: {
  readonly currentName: string;
  readonly rename: ReturnType<typeof useRenameGroupMutation>;
  readonly onDone: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(currentName);
  const [shown, setShown] = useState<FieldErrorKey | null>(null);
  const field = useRef<HTMLInputElement>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rename.isPending) return;
    const next = normalizeGroupName(name);
    const problem = checkGroupName(next);
    setShown(problem === null ? null : fieldErrorKey('groupName', problem));
    if (problem !== null) {
      field.current?.focus();
      return;
    }
    if (next === currentName) {
      onDone();
      return;
    }
    rename.mutate(next, {
      onSuccess: () => {
        notify({ kind: 'success', key: 'groups.renamed' });
        onDone();
      },
    });
  }

  const error = rename.isError ? rename.error : null;
  const serverName = isApiError(error)
    ? error.fieldErrors.find((e) => e.field === 'name')
    : undefined;
  const fieldError = shown ?? (serverName ? fieldErrorKey('groupName', serverName.reason) : null);
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        ref={field}
        name="groupName"
        label={t('groups.name')}
        hint={t('groups.nameHint')}
        dir="auto"
        autoComplete="off"
        readOnly={rename.isPending}
        value={name}
        error={fieldError === null ? undefined : t(fieldError)}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      {error !== null && serverName === undefined && (
        <p role="alert" className="text-danger">
          {t(errorKey(error))}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onDone} disabled={rename.isPending}>
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          disabled={rename.isPending}
          className="rounded-md bg-accent px-4 py-2 text-on-accent"
        >
          {rename.isPending ? t('groups.saving') : t('groups.save')}
        </button>
      </div>
    </form>
  );
}
