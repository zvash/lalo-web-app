import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { can } from '@/features/organizations';
import { InviteDialog, type InviteProps } from './InviteDialog';
export function InviteButton(props: InviteProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!can(props.myRole, 'invitations.inviteMember')) return null;
  return (
    <>
      <button
        type="button"
        className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-on-accent"
        onClick={() => {
          setOpen(true);
        }}
      >
        {t('invite.open')}
      </button>
      <InviteDialog
        {...props}
        open={open}
        onClose={() => {
          setOpen(false);
        }}
      />
    </>
  );
}
