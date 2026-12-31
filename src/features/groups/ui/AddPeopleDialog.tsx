import { useMemo, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { ParseKeys } from 'i18next';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ErrorCodes, isApiError, useApiClient } from '@/shared/api';
import { errorKey, fieldErrorKey } from '@/shared/i18n';
import { nextAttempt, type IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import { notify } from '@/shared/lib/notifications';
import { Dialog } from '@/shared/ui';
import { PeopleList } from '@/features/members';
import { useAddPeopleMutation, type AddPeopleBody } from '../api/mutations';
import { groupMembersQuery } from '../api/queries';
import { ADD_MAX_PEOPLE, GROUP_MAX_MEMBERS, problemsByPerson } from '../model/group-rules';
import { PeoplePicker } from './PeoplePicker';

export interface AddPeopleDialogProps {
  readonly workspaceId: string;
  readonly conversationId: string;
  readonly groupName: string;
  readonly meId: string;
  readonly open: boolean;
  readonly onClose: () => void;
}

type Step = 'pick' | 'warn';

/**
 * GRP-05, GRP-06, GRP-11 (Q6): choose people → the history warning names them → only "Add and share history" sends
 * the request. The dialog's content renders only while open, so EVERY add starts at "pick" and passes the warning.
 */
export function AddPeopleDialog(props: AddPeopleDialogProps) {
  const add = useAddPeopleMutation(props.workspaceId, props.conversationId);
  const close = () => {
    add.reset();
    props.onClose();
  };
  return (
    <Dialog
      open={props.open}
      onClose={close}
      busy={add.isPending}
      title={
        <Trans<ParseKeys>
          i18nKey="groups.addTitle"
          values={{ name: props.groupName }}
          components={{ name: <bdi dir="auto" /> }}
        />
      }
    >
      <AddPeopleSteps {...props} add={add} onDone={close} />
    </Dialog>
  );
}

function AddPeopleSteps({
  workspaceId,
  conversationId,
  meId,
  add,
  onDone,
}: AddPeopleDialogProps & {
  readonly add: ReturnType<typeof useAddPeopleMutation>;
  readonly onDone: () => void;
}) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>('pick');
  const [people, setPeople] = useState<readonly string[]>([]);
  const attempt = useRef<IdempotentAttempt<AddPeopleBody> | null>(null);
  // People already in the group (the loaded pages) cannot be chosen; the server still answers alreadyMembers.
  const members = useInfiniteQuery(groupMembersQuery(useApiClient(), workspaceId, conversationId));
  const inGroup = useMemo(
    () =>
      new Set(
        members.data?.pages.flatMap((page) =>
          page.items.filter((m) => m.status === 'ACTIVE').map((m) => m.userId),
        ) ?? [],
      ),
    [members.data],
  );
  const error = add.isError ? add.error : null;
  const sent = add.variables?.input.body.userIds ?? [];
  const byPerson = problemsByPerson(isApiError(error) ? error.fieldErrors : [], 'userIds', sent);
  const personProblem =
    isApiError(error) &&
    (error.is(ErrorCodes.NOT_ACTIVE_MEMBERS) || error.is(ErrorCodes.REMOVED_BY_CREATOR));

  function confirm() {
    attempt.current = nextAttempt(attempt.current, { userIds: people });
    add.mutate(attempt.current, {
      onSuccess: (result) => {
        attempt.current = null;
        if (result.alreadyMembers.length === 0) {
          notify({
            kind: 'success',
            key: 'groups.added',
            values: { count: result.added.length },
          });
          onDone();
        }
      },
      onError: (failure) => {
        // A person the server refused: back to the list with their chips marked (backend TRD 9.4).
        if (
          isApiError(failure) &&
          (failure.is(ErrorCodes.NOT_ACTIVE_MEMBERS) || failure.is(ErrorCodes.REMOVED_BY_CREATOR))
        )
          setStep('pick');
      },
    });
  }

  // GRP-05: derive mixed results from the mutation, the only copy of the response.
  if (add.isSuccess && add.data.alreadyMembers.length > 0) {
    const { added, alreadyMembers } = add.data;
    return (
      <div className="flex flex-col gap-3">
        <p>
          {added.length === 0 ? (
            t('groups.addedNone')
          ) : (
            <Trans<ParseKeys>
              i18nKey="groups.addedList"
              components={{
                people: <PeopleList workspaceId={workspaceId} meId={meId} ids={added} />,
              }}
            />
          )}
        </p>
        <p>
          <Trans<ParseKeys>
            i18nKey="groups.alreadyList"
            components={{
              people: <PeopleList workspaceId={workspaceId} meId={meId} ids={alreadyMembers} />,
            }}
          />
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onDone}
            className="rounded-md bg-accent px-4 py-2 text-on-accent"
          >
            {t('groups.done')}
          </button>
        </div>
      </div>
    );
  }
  if (step === 'warn')
    return (
      <div className="flex flex-col gap-3">
        <section
          aria-labelledby="history-warning"
          className="rounded-lg border border-accent bg-accent-soft p-3 text-ink"
        >
          <h3 id="history-warning" className="font-semibold">
            {t('groups.warningTitle')}
          </h3>
          <p>
            <Trans<ParseKeys>
              i18nKey="groups.warningBody"
              components={{
                people: <PeopleList workspaceId={workspaceId} meId={meId} ids={people} />,
              }}
            />
          </p>
        </section>
        {error !== null && (
          <p role="alert" className="text-danger">
            {isApiError(error) && error.is(ErrorCodes.GROUP_FULL)
              ? t('groups.full', { max: GROUP_MAX_MEMBERS })
              : t(errorKey(error))}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            disabled={add.isPending}
            onClick={() => {
              add.reset();
              setStep('pick');
            }}
          >
            {t('groups.back')}
          </button>
          <button
            type="button"
            disabled={add.isPending}
            onClick={confirm}
            className="rounded-md bg-accent px-4 py-2 text-on-accent"
          >
            {add.isPending ? t('groups.adding') : t('groups.addConfirm')}
          </button>
        </div>
      </div>
    );
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (people.length > 0) setStep('warn');
      }}
      className="flex flex-col gap-4"
    >
      <PeoplePicker
        workspaceId={workspaceId}
        meId={meId}
        label={t('groups.people')}
        hint={t('groups.addHint', { max: ADD_MAX_PEOPLE })}
        selected={people}
        onChange={setPeople}
        max={ADD_MAX_PEOPLE}
        excluded={inGroup}
        problems={byPerson}
        error={
          personProblem && isApiError(error) ? t(fieldErrorKey('people', error.code)) : undefined
        }
      />
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onDone}>
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          disabled={people.length === 0}
          className="rounded-md bg-accent px-4 py-2 text-on-accent disabled:opacity-60"
        >
          {t('groups.next')}
        </button>
      </div>
    </form>
  );
}
