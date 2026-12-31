import { useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorCodes, isApiError, type Conversation } from '@/shared/api';
import { errorKey, fieldErrorKey, type FieldErrorKey } from '@/shared/i18n';
import { nextAttempt, type IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import { Dialog, TextField } from '@/shared/ui';
import { useCreateGroupMutation, type CreateGroupBody } from '../api/mutations';
import {
  checkGroupName,
  CREATE_MAX_PEOPLE,
  GROUP_MAX_MEMBERS,
  normalizeGroupName,
  problemsByPerson,
} from '../model/group-rules';
import { PeoplePicker } from './PeoplePicker';

export interface CreateGroupDialogProps {
  readonly workspaceId: string;
  readonly meId: string;
  readonly open: boolean;
  readonly onClose: () => void;
  /** The group exists: the caller closes the dialog and opens the group (Q20). */
  readonly onCreated: (group: Conversation) => void;
}

/** GRP-01–GRP-04: name and people. No history warning here: a new group has no history yet (Q6). */
export function CreateGroupDialog(props: CreateGroupDialogProps) {
  const { t } = useTranslation();
  const create = useCreateGroupMutation(props.workspaceId);
  const close = () => {
    create.reset();
    props.onClose();
  };
  return (
    <Dialog
      open={props.open}
      onClose={close}
      busy={create.isPending}
      title={t('groups.createTitle')}
    >
      <CreateGroupForm {...props} create={create} onCancel={close} />
    </Dialog>
  );
}

function CreateGroupForm({
  workspaceId,
  meId,
  onCreated,
  create,
  onCancel,
}: CreateGroupDialogProps & {
  readonly create: ReturnType<typeof useCreateGroupMutation>;
  readonly onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [people, setPeople] = useState<readonly string[]>([]);
  // Client checks shown after a submit; server answers are derived from `create.error` below.
  const [shown, setShown] = useState<{
    readonly name?: FieldErrorKey;
    readonly people?: FieldErrorKey;
  }>({});
  const attempt = useRef<IdempotentAttempt<CreateGroupBody> | null>(null); // one key per action (TRD 7.3)
  const nameRef = useRef<HTMLInputElement>(null);
  const peopleRef = useRef<HTMLInputElement>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (create.isPending) return;
    const body: CreateGroupBody = { name: normalizeGroupName(name), memberIds: people };
    const nameProblem = checkGroupName(body.name);
    const next = {
      ...(nameProblem === null ? {} : { name: fieldErrorKey('groupName', nameProblem) }),
      ...(people.length === 0 ? { people: fieldErrorKey('people', 'SIZE') } : {}),
    };
    setShown(next);
    if (next.name !== undefined) nameRef.current?.focus();
    else if (next.people !== undefined) peopleRef.current?.focus();
    if (nameProblem !== null || people.length === 0) return;
    attempt.current = nextAttempt(attempt.current, body); // same body after an error → same key
    create.mutate(attempt.current, {
      onSuccess: (group) => {
        attempt.current = null;
        onCreated(group);
      },
    });
  }

  // The server's answer, in the dialog's terms (backend TRD 9.4, 9.5).
  const error = create.isError ? create.error : null;
  const sent = create.variables?.input.body.memberIds ?? []; // the list that was SENT: errors index into it
  const fieldErrors = isApiError(error) ? error.fieldErrors : [];
  const serverName = fieldErrors.find((e) => e.field === 'name');
  const serverPeople = fieldErrors.find((e) => e.field.startsWith('memberIds'));
  const byPerson = problemsByPerson(fieldErrors, 'memberIds', sent);
  const nameError =
    shown.name ?? (serverName ? fieldErrorKey('groupName', serverName.reason) : undefined);
  const peopleError =
    shown.people ??
    (isApiError(error) && error.is(ErrorCodes.NOT_ACTIVE_MEMBERS)
      ? fieldErrorKey('people', 'NOT_ACTIVE_MEMBERS')
      : serverPeople
        ? fieldErrorKey('people', serverPeople.reason)
        : undefined);
  const formError =
    error === null || serverName !== undefined || peopleError !== undefined
      ? null
      : isApiError(error) && error.is(ErrorCodes.GROUP_FULL)
        ? t('groups.full', { max: GROUP_MAX_MEMBERS })
        : t(errorKey(error));

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        ref={nameRef}
        name="groupName"
        label={t('groups.name')}
        hint={t('groups.nameHint')}
        dir="auto" // user content (TRD 8.4)
        autoComplete="off"
        readOnly={create.isPending}
        value={name}
        error={nameError === undefined ? undefined : t(nameError)}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      <PeoplePicker
        workspaceId={workspaceId}
        meId={meId}
        label={t('groups.people')}
        hint={t('groups.peopleHint', { max: CREATE_MAX_PEOPLE })}
        selected={people}
        onChange={setPeople}
        max={CREATE_MAX_PEOPLE}
        problems={byPerson}
        error={peopleError === undefined ? undefined : t(peopleError)}
        disabled={create.isPending}
        inputRef={peopleRef}
      />
      <p className="text-sm text-ink-muted">{t('groups.historyNote')}</p>
      {formError !== null && (
        <p role="alert" className="text-danger">
          {formError}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel} disabled={create.isPending}>
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          className="rounded-md bg-accent px-4 py-2 text-on-accent"
          disabled={create.isPending}
        >
          {create.isPending ? t('groups.creating') : t('groups.create')}
        </button>
      </div>
    </form>
  );
}
