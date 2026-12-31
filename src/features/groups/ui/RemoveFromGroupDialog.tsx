import type { RefObject } from 'react';
import type { ParseKeys } from 'i18next';
import { Trans, useTranslation } from 'react-i18next';
import { ErrorCodes, isApiError } from '@/shared/api';
import { errorKey } from '@/shared/i18n';
import { notify } from '@/shared/lib/notifications';
import { ConfirmDialog } from '@/shared/ui';
import { useLabelString, usePerson } from '@/features/members';
import { useRemoveFromGroupMutation } from '../api/mutations';

/** GRP-07: the creator removes one person after a confirmation (Cancel has the first focus, TRD 8.8). */
export function RemoveFromGroupDialog({
  workspaceId,
  conversationId,
  userId,
  open,
  onClose,
  fallbackFocus,
}: {
  readonly workspaceId: string;
  readonly conversationId: string;
  readonly userId: string;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const remove = useRemoveFromGroupMutation(workspaceId, conversationId);
  const name = useLabelString(usePerson(workspaceId, userId));
  const alreadyGone = isApiError(remove.error) && remove.error.is(ErrorCodes.NOT_A_GROUP_MEMBER);
  const close = () => {
    remove.reset();
    onClose();
  };
  return (
    <ConfirmDialog
      open={open}
      onClose={close}
      pending={remove.isPending}
      error={remove.isError && !alreadyGone ? t(errorKey(remove.error)) : undefined}
      {...(fallbackFocus === undefined ? {} : { fallbackFocus })}
      title={
        <Trans<ParseKeys>
          i18nKey="groups.removeTitle"
          values={{ name }}
          components={{ name: <bdi /> }}
        />
      }
      confirmLabel={t('groups.remove')}
      pendingLabel={t('groups.removing')}
      onConfirm={() => {
        remove.mutate(
          { userId },
          {
            onSuccess: () => {
              notify({ kind: 'success', key: 'groups.removed', values: { name } });
              close();
            },
            onError: (failure) => {
              // Q10: after a lost 204 (or someone else's removal) the person is already out.
              if (isApiError(failure) && failure.is(ErrorCodes.NOT_A_GROUP_MEMBER)) {
                notify({ kind: 'info', key: 'groups.alreadyRemoved', values: { name } });
                close();
              }
            },
          },
        );
      }}
    >
      {t('groups.removeBody')}
    </ConfirmDialog>
  );
}
