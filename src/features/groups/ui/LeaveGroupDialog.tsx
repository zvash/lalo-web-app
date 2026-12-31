import type { RefObject } from 'react';
import type { ParseKeys } from 'i18next';
import { Trans, useTranslation } from 'react-i18next';
import { errorKey } from '@/shared/i18n';
import { ConfirmDialog } from '@/shared/ui';
import { isAlreadyLeft, useLeaveGroupMutation } from '../api/mutations';
import { leaveNote } from '../model/group-rules';

/**
 * GRP-09, GRP-10: leave after a confirmation. The creator reads who gets the role (the longest member, without a
 * name: Q11); the last member reads that the group closes. On success the page runs the conversation exit (onLeft).
 */
export function LeaveGroupDialog({
  workspaceId,
  conversationId,
  groupName,
  isCreator,
  memberCount,
  open,
  onClose,
  onLeft,
  fallbackFocus,
}: {
  readonly workspaceId: string;
  readonly conversationId: string;
  readonly groupName: string;
  readonly isCreator: boolean;
  readonly memberCount: number;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onLeft: () => void;
  readonly fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const leave = useLeaveGroupMutation(workspaceId);
  const note = leaveNote({ isCreator, memberCount });
  const close = () => {
    leave.reset();
    onClose();
  };
  return (
    <ConfirmDialog
      open={open}
      onClose={close}
      pending={leave.isPending}
      error={leave.isError && !isAlreadyLeft(leave.error) ? t(errorKey(leave.error)) : undefined}
      {...(fallbackFocus === undefined ? {} : { fallbackFocus })}
      title={
        <Trans<ParseKeys>
          i18nKey="groups.leaveTitle"
          values={{ name: groupName }}
          components={{ name: <bdi dir="auto" /> }}
        />
      }
      confirmLabel={t('groups.leave')}
      pendingLabel={t('groups.leaving')}
      onConfirm={() => {
        leave.mutate(
          { conversationId },
          {
            onSuccess: onLeft,
            onError: (failure) => {
              if (isAlreadyLeft(failure)) onLeft(); // Q10: a retry after a lost 204
            },
          },
        );
      }}
    >
      <p>{t('groups.leaveBody')}</p>
      {note === 'creator' && <p className="mt-2">{t('groups.leaveCreator')}</p>}
      {note === 'last' && <p className="mt-2">{t('groups.leaveLast')}</p>}
    </ConfirmDialog>
  );
}
