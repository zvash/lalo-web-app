import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { errorKey } from '@/shared/i18n';
import { ConfirmDialog } from '@/shared/ui';
import { useLeaveOrganizationMutation } from '../api/mutations';
interface Props {
  workspaceId: string;
  orgName: string;
  onLeft: () => void;
}
export function LeaveOrganizationSection({ workspaceId, orgName, onLeft }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const leave = useLeaveOrganizationMutation(workspaceId);
  return (
    <section aria-labelledby="leave-title" className="mt-8 border-t border-line pt-6">
      <h2 id="leave-title" className="font-semibold">
        {t('leave.title')}
      </h2>
      <p className="text-ink-muted">{t('leave.body')}</p>
      <button
        type="button"
        onClick={() => {
          leave.reset();
          setOpen(true);
        }}
        className="mt-3 rounded border border-danger px-4 py-2 text-danger"
      >
        {t('leave.open')}
      </button>
      <ConfirmDialog
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        pending={leave.isPending}
        error={leave.isError ? t(errorKey(leave.error)) : undefined}
        title={
          <Trans
            i18nKey="leave.confirmTitle"
            values={{ org: orgName }}
            components={{ org: <bdi /> }}
          />
        }
        confirmLabel={t('leave.confirm')}
        pendingLabel={t('leave.leaving')}
        onConfirm={() => {
          leave.mutate(undefined, { onSuccess: onLeft });
        }}
      >
        {t('leave.confirmBody')}
      </ConfirmDialog>
    </section>
  );
}
