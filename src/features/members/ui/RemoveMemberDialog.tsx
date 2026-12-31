import type { RefObject } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { ErrorCodes, isApiError } from '@/shared/api';
import { errorKey } from '@/shared/i18n';
import { notify } from '@/shared/lib/notifications';
import { ConfirmDialog } from '@/shared/ui';
import { useRemoveMemberMutation } from '../api/mutations';
import { useLabelString, usePerson } from './use-person';
interface Props {
  workspaceId: string;
  orgName: string;
  userId: string;
  open: boolean;
  onClose: () => void;
  fallbackFocus: RefObject<HTMLElement | null>;
}
export function RemoveMemberDialog({
  workspaceId,
  orgName,
  userId,
  open,
  onClose,
  fallbackFocus,
}: Props) {
  const { t } = useTranslation();
  const remove = useRemoveMemberMutation(workspaceId);
  const name = useLabelString(usePerson(workspaceId, userId));
  const error =
    remove.isError && !(isApiError(remove.error) && remove.error.is(ErrorCodes.MEMBER_NOT_FOUND))
      ? t(errorKey(remove.error))
      : undefined;
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      pending={remove.isPending}
      error={error}
      fallbackFocus={fallbackFocus}
      title={
        <Trans
          i18nKey="members.removeTitle"
          values={{ name, org: orgName }}
          components={{ name: <bdi />, org: <bdi /> }}
        />
      }
      confirmLabel={t('members.removeConfirm')}
      pendingLabel={t('members.removing')}
      onConfirm={() => {
        remove.mutate(
          { userId },
          {
            onSuccess: () => {
              notify({ kind: 'success', key: 'members.removed', values: { name } });
              onClose();
              requestAnimationFrame(() => {
                fallbackFocus.current?.focus();
              });
            },
            onError: (failure) => {
              if (isApiError(failure) && failure.is(ErrorCodes.MEMBER_NOT_FOUND)) {
                // Q2: already gone
                notify({ kind: 'info', key: 'members.alreadyGone', values: { name } });
                onClose();
                requestAnimationFrame(() => {
                  fallbackFocus.current?.focus();
                });
              }
            },
          },
        );
      }}
    >
      {t('members.removeBody')}
    </ConfirmDialog>
  );
}
